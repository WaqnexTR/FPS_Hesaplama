(() => {
    const config = window.WAQOFPS_BACKEND || {};
    const configured = config.supabaseUrl &&
        config.publishableKey &&
        !config.supabaseUrl.includes("YOUR_PROJECT_REF") &&
        !config.publishableKey.includes("YOUR_SUPABASE_PUBLISHABLE_KEY");
    const client = configured && window.supabase
        ? window.supabase.createClient(config.supabaseUrl, config.publishableKey)
        : null;
    const language = () => document.documentElement.lang === "en" ? "en" : "tr";

    function setStatus(kind, message) {
        const node = document.getElementById(`${kind}-status`);
        if (node) node.textContent = message;
    }

    function renderQuestions(posts) {
        const list = document.getElementById("question-list");
        if (!list) return;
        list.replaceChildren();
        if (!posts.length) {
            const empty = document.createElement("p");
            empty.className = "community-status";
            empty.textContent = language() === "tr"
                ? "Henüz yayımlanmış soru yok."
                : "No published questions yet.";
            list.appendChild(empty);
            return;
        }

        posts.forEach(post => {
            const entry = document.createElement("article");
            entry.className = "feedback-entry";
            const label = document.createElement("b");
            label.textContent = language() === "tr" ? "SORU" : "QUESTION";
            const message = document.createElement("p");
            message.textContent = post.body;
            entry.append(label, message);
            if (post.reply) {
                const replyLabel = document.createElement("b");
                replyLabel.className = "admin-reply-label";
                replyLabel.textContent = language() === "tr" ? "WAQOFPS YANITI" : "WAQOFPS REPLY";
                const reply = document.createElement("p");
                reply.className = "admin-reply";
                reply.textContent = post.reply;
                entry.append(replyLabel, reply);
            }
            list.appendChild(entry);
        });
    }

    async function loadPublishedPosts() {
        if (!client) {
            const msg = language() === "tr"
                ? "Yayımlama sistemi henüz bağlanmadı."
                : "The publishing system is not connected yet.";
            setStatus("question", msg);
            renderQuestions([]);
            return;
        }
        const { data, error } = await client
            .from("community_posts")
            .select("id,kind,body,reply,created_at")
            .eq("status", "approved")
            .eq("kind", "question")
            .order("created_at", { ascending: false })
            .limit(50);
        if (error) {
            const msg = language() === "tr"
                ? "Sorular şu anda yüklenemedi. Lütfen daha sonra tekrar dene."
                : "Posts could not be loaded. Please try again later.";
            setStatus("question", msg);
            return;
        }
        renderQuestions(data);
    }

    async function submitPost(event, kind) {
        event.preventDefault();
        const form = event.currentTarget;
        const textarea = document.getElementById(`${kind}-text`);
        const message = textarea.value.trim();
        if (!message) return;
        if (!client) {
            setStatus(kind, language() === "tr"
                ? "Gönderim için önce veritabanı bağlantısı kurulmalı."
                : "Connect the database before submitting.");
            return;
        }
        const button = form.querySelector("button[type='submit']");
        button.disabled = true;
        setStatus(kind, language() === "tr" ? "Gönderiliyor…" : "Sending…");
        const { error } = await client.from("community_posts").insert({ kind, body:message });
        button.disabled = false;
        if (error) {
            setStatus(kind, language() === "tr"
                ? "Gönderilemedi. Lütfen biraz sonra tekrar dene."
                : "Could not submit. Please try again shortly.");
            return;
        }
        textarea.value = "";
        setStatus(kind, language() === "tr"
            ? "Gönderin alındı. Yönetici onayından sonra yayımlanacak."
            : "Received. It will be published after admin approval.");
    }

    document.getElementById("question-form")?.addEventListener("submit", event => submitPost(event, "question"));
    window.refreshCommunityLanguage = loadPublishedPosts;
    loadPublishedPosts();
})();
