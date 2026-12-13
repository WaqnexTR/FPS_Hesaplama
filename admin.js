(() => {
    const loginPanel = document.getElementById("login-panel");
    const dashboard = document.getElementById("dashboard");
    const loginForm = document.getElementById("login-form");
    const loginMessage = document.getElementById("login-message");
    const dashboardMessage = document.getElementById("dashboard-message");
    const list = document.getElementById("post-list");
    const filter = document.getElementById("status-filter");
    const config = window.WAQOFPS_BACKEND || {};
    const configured = config.supabaseUrl && config.publishableKey &&
        !config.supabaseUrl.includes("YOUR_PROJECT_REF") &&
        !config.publishableKey.includes("YOUR_SUPABASE_PUBLISHABLE_KEY");

    if (!configured || !window.supabase) {
        loginMessage.textContent = "Önce backend-config.js dosyasına Supabase proje URL'si ve publishable key eklenmeli.";
        loginForm.querySelector("button[type='submit']").disabled = true;
        return;
    }

    const client = window.supabase.createClient(config.supabaseUrl, config.publishableKey);

    function setBusy(button, busy, label) {
        button.disabled = busy;
        if (label) button.textContent = label;
    }

    async function verifyAdmin(user) {
        const { data, error } = await client
            .from("community_admins")
            .select("user_id")
            .eq("user_id", user.id)
            .maybeSingle();
        if (error || !data) {
            await client.auth.signOut();
            loginMessage.textContent = "Bu hesap yönetici olarak yetkilendirilmemiş.";
            return false;
        }
        loginPanel.hidden = true;
        dashboard.hidden = false;
        await loadPosts();
        return true;
    }

    loginForm.addEventListener("submit", async event => {
        event.preventDefault();
        const button = loginForm.querySelector("button[type='submit']");
        setBusy(button, true, "Giriş yapılıyor…");
        loginMessage.textContent = "";
        const { data, error } = await client.auth.signInWithPassword({
            email:document.getElementById("admin-email").value.trim(),
            password:document.getElementById("admin-password").value
        });
        setBusy(button, false, "Giriş yap");
        if (error) {
            loginMessage.textContent = "Giriş yapılamadı. E-posta ve şifreni kontrol et.";
            return;
        }
        await verifyAdmin(data.user);
    });

    async function loadPosts() {
        dashboardMessage.textContent = "Sorular yükleniyor…";
        list.replaceChildren();
        let query = client.from("community_posts")
            .select("id,kind,body,reply,status,created_at")
            .eq("kind", "question")
            .order("created_at", { ascending:false })
            .limit(200);
        if (filter.value !== "all") query = query.eq("status", filter.value);
        const { data, error } = await query;
        if (error) {
            dashboardMessage.textContent = "Sorular alınamadı. Veritabanı izinlerini kontrol et.";
            return;
        }
        dashboardMessage.textContent = `${data.length} soru gösteriliyor.`;
        if (!data.length) {
            const empty = document.createElement("div");
            empty.className = "empty";
            empty.textContent = "Bu filtrede soru yok.";
            list.appendChild(empty);
            return;
        }
        data.forEach(post => list.appendChild(createPostCard(post)));
    }

    function createPostCard(post) {
        const card = document.createElement("article");
        card.className = "post";
        const header = document.createElement("div");
        header.className = "post-head";
        const badge = document.createElement("span");
        badge.className = "badge";
        const labels = { question:"Soru", pending:"Onay bekliyor", approved:"Yayımlandı", rejected:"Reddedildi" };
        badge.textContent = `${labels[post.kind] || post.kind} · ${labels[post.status] || post.status}`;
        const date = document.createElement("time");
        date.dateTime = post.created_at;
        date.textContent = new Date(post.created_at).toLocaleString("tr-TR");
        header.append(badge, date);
        const body = document.createElement("p");
        body.className = "post-body";
        body.textContent = post.body;
        card.append(header, body);
        if (post.reply) {
            const reply = document.createElement("div");
            reply.className = "existing-reply";
            reply.textContent = `Mevcut yanıt: ${post.reply}`;
            card.appendChild(reply);
        }

        const actions = document.createElement("div");
        actions.className = "actions";
        const approve = document.createElement("button");
        approve.type = "button";
        approve.className = "action approve";
        approve.textContent = post.status === "approved" ? "Yayımlandı ✓" : "Onayla ve yayımla";
        approve.disabled = post.status === "approved";
        approve.addEventListener("click", () => updatePost(post.id, { status:"approved" }));
        const reject = document.createElement("button");
        reject.type = "button";
        reject.className = "action reject";
        reject.textContent = post.status === "rejected" ? "Reddedildi" : "Reddet";
        reject.disabled = post.status === "rejected";
        reject.addEventListener("click", () => updatePost(post.id, { status:"rejected" }));
        actions.append(approve, reject);
        card.appendChild(actions);

        const replyForm = document.createElement("form");
        replyForm.className = "reply-form";
        const replyLabel = document.createElement("label");
        replyLabel.textContent = "Yanıt yaz (yanıtlayınca yayımlanır)";
        const replyInput = document.createElement("textarea");
        replyInput.maxLength = 1000;
        replyInput.value = post.reply || "";
        replyInput.placeholder = "Yanıtını yaz…";
        const saveReply = document.createElement("button");
        saveReply.type = "submit";
        saveReply.className = "primary";
        saveReply.textContent = "Yanıtla ve yayımla";
        replyForm.append(replyLabel, replyInput, saveReply);
        replyForm.addEventListener("submit", event => {
            event.preventDefault();
            const replyText = replyInput.value.trim();
            if (!replyText) return;
            updatePost(post.id, { reply:replyText, status:"approved" }, saveReply);
        });
        card.appendChild(replyForm);
        return card;
    }

    async function updatePost(id, changes, button) {
        if (button) setBusy(button, true, "Kaydediliyor…");
        dashboardMessage.textContent = "";
        const { error } = await client.from("community_posts").update(changes).eq("id", id);
        if (button) setBusy(button, false, "Yanıtla ve yayımla");
        if (error) {
            dashboardMessage.textContent = "Değişiklik kaydedilemedi. Yetki ve veritabanı kurulumunu kontrol et.";
            return;
        }
        dashboardMessage.textContent = "Değişiklik kaydedildi.";
        await loadPosts();
    }

    filter.addEventListener("change", loadPosts);
    document.getElementById("sign-out").addEventListener("click", async () => {
        await client.auth.signOut();
        dashboard.hidden = true;
        loginPanel.hidden = false;
        loginMessage.textContent = "Çıkış yapıldı.";
    });

    client.auth.getSession().then(({ data }) => {
        if (data.session) verifyAdmin(data.session.user);
    });
})();
