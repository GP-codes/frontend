const BASE_URL = const BASE_URL = "https://backend-mrkh.onrender.com";
const POSTS_URL = `${BASE_URL}/posts`;
const USERS_URL = `${BASE_URL}/users`;
const COMMENTS_URL = `${BASE_URL}/comments`;
const FOLLOWERS_URL = `${BASE_URL}/followers`;

const likedPostIds = new Set(
    JSON.parse(localStorage.getItem("friendbookLikedPosts") || "[]")
);

function saveLikedPosts() {
    localStorage.setItem("friendbookLikedPosts", JSON.stringify([...likedPostIds]));
}

function getActiveUserId() {
    const savedId = Number(localStorage.getItem("friendbookUserId"));
    return Number.isInteger(savedId) && savedId > 0 ? savedId : null;
}

function setActiveUserId(userId) {
    localStorage.setItem("friendbookUserId", String(userId));
}

function logoutUser() {
    localStorage.removeItem("friendbookUserId");
    window.location.href = "login.html";
}

function bindLogoutButton() {
    const logoutTargets = document.querySelectorAll("#logout-btn, .btn-logout");
    logoutTargets.forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            logoutUser();
        });
    });
}

function formatTimestamp(rawDate) {
    if (!rawDate) return "Just now";
    const parsed = new Date(rawDate);
    return Number.isNaN(parsed.getTime()) ? String(rawDate) : parsed.toLocaleString();
}

function getEntityName(obj, fallback = "Unknown User") {
    if (!obj) return fallback;
    if (typeof obj === "string") return obj;
    return obj.name || fallback;
}

async function fetchJson(url, options = {}) {
    const res = await fetch(url, options);
    if (!res.ok) {
        throw new Error(`HTTP ${res.status} on ${url}`);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
}

async function loadUsers(usersListCache = null) {
    const users = usersListCache || await fetchJson(USERS_URL);
    if (!Array.isArray(users) || users.length === 0) return [];

    const activeId = getActiveUserId();
    const matchedUser = users.find(u => Number(u.id) === activeId);

    const userSelect = document.getElementById("post-user-id");
    if (userSelect) {
        if (matchedUser) {
            userSelect.innerHTML = `<option value="${escapeHTML(matchedUser.id)}">${escapeHTML(matchedUser.name)} (ID ${escapeHTML(matchedUser.id)})</option>`;
            userSelect.value = String(matchedUser.id);
            userSelect.disabled = true;
        } else {
            userSelect.innerHTML = `<option value="">Log in first</option>`;
            userSelect.disabled = true;
        }
    }

    renderActiveUserBadge(users);
    return users;
}

function renderActiveUserBadge(users) {
    const badge = document.getElementById("active-user-badge");
    if (!badge) return;
    const activeId = getActiveUserId();
    if (!activeId) {
        badge.textContent = "Not logged in";
        return;
    }
    const user = users.find(u => Number(u.id) === activeId);
    badge.textContent = user ? `Active: ${user.name} (#${user.id})` : `Active User ID: ${activeId}`;
}

async function followUser(targetUserId) {
    const followerId = getActiveUserId();
    if (!followerId) {
        alert("Please log in first to follow users.");
        return;
    }

    const followingId = Number(targetUserId);
    if (!followingId) return;
    if (followerId === followingId) {
        alert("You cannot follow yourself.");
        return;
    }

    try {
        await fetchJson(
            `${FOLLOWERS_URL}?followerId=${encodeURIComponent(followerId)}&followingId=${encodeURIComponent(followingId)}`,
            { method: "POST" }
        );
        await refreshAllViews();
    } catch (err) {
        console.error("Follow failed:", err);
        alert("Could not follow user.");
    }
}

async function getFollowerCount(userId) {
    try {
        const list = await fetchJson(`${FOLLOWERS_URL}/${encodeURIComponent(userId)}`);
        return Array.isArray(list) ? list.length : 0;
    } catch {
        return 0;
    }
}

function getCommentBody(comment) {
    return comment.content ?? comment.text ?? comment.body ?? "";
}

function getCommentAuthor(comment) {
    if (typeof comment.author === "object" && comment.author !== null) {
        return comment.author.name || "User";
    }
    return comment.author || comment.commenter?.name || "User";
}

function createPostElement(post, comments = [], followerCount = null) {
    const newCard = document.createElement("div");
    newCard.classList.add("card", "post-card", "dynamic-post");

    const authorObj = typeof post.author === "object" && post.author !== null ? post.author : null;
    const authorName = getEntityName(post.author, "Unknown User");
    const authorId = authorObj?.id ?? post.authorId ?? null;
    const isLiked = likedPostIds.has(post.id);

    const commentsHtml = comments
        .map(c => `
            <div class="comment-item">
                <strong>${escapeHTML(getCommentAuthor(c))}:</strong>
                <span>${escapeHTML(getCommentBody(c))}</span>
            </div>
        `)
        .join("");

    const followerText = followerCount !== null ? ` · ${followerCount} followers` : "";
    const followBtnHtml = authorId
        ? `<button type="button" class="btn-follow" data-user-id="${escapeHTML(authorId)}">Follow</button>`
        : "";

    newCard.innerHTML = `
        <div class="post-header">
            <div>
                <h4 class="post-author">${escapeHTML(authorName)}</h4>
                <span class="post-time">${escapeHTML(formatTimestamp(post.createdAt))}${escapeHTML(followerText)}</span>
            </div>
            <div class="post-actions-header">
                ${followBtnHtml}
                <button type="button" class="btn-edit" title="Edit Post">Edit</button>
                <button type="button" class="btn-delete" title="Delete Post">&times;</button>
            </div>
        </div>
        <p class="post-text">${escapeHTML(post.content)}</p>
        <hr class="post-divider">
        <div class="post-actions">
            <button type="button" class="btn-action btn-like">${isLiked ? "Liked" : "Like"}</button>
            <button type="button" class="btn-action btn-focus-comment">Comment (${comments.length})</button>
        </div>
        <div class="comments-section">
            <div class="comments-list">${commentsHtml}</div>
            <div class="comment-form">
                <input type="text" class="comment-input" placeholder="Write a comment...">
                <button type="button" class="btn-comment-submit">Reply</button>
            </div>
        </div>
    `;

    const followBtn = newCard.querySelector(".btn-follow");
    if (followBtn) {
        followBtn.addEventListener("click", () => followUser(followBtn.dataset.userId));
    }

    const likeBtn = newCard.querySelector(".btn-like");
    likeBtn.addEventListener("click", () => {
        if (likedPostIds.has(post.id)) {
            likedPostIds.delete(post.id);
            likeBtn.textContent = "Like";
        } else {
            likedPostIds.add(post.id);
            likeBtn.textContent = "Liked";
        }
        saveLikedPosts();
    });

    const commentInput = newCard.querySelector(".comment-input");
    newCard.querySelector(".btn-focus-comment").addEventListener("click", () => {
        commentInput.focus();
    });

    newCard.querySelector(".btn-edit").addEventListener("click", async () => {
        const updatedInput = prompt("Edit your post:", post.content ?? "");
        if (updatedInput === null) return;
        const updatedContent = updatedInput.trim();
        if (!updatedContent) {
            alert("Post content cannot be empty.");
            return;
        }
        try {
            await fetchJson(`${POSTS_URL}/${encodeURIComponent(post.id)}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ content: updatedContent })
            });
            await refreshAllViews();
        } catch (err) {
            console.error("Failed to update post:", err);
            alert("Could not update post.");
        }
    });

    newCard.querySelector(".btn-delete").addEventListener("click", async () => {
        try {
            await fetchJson(`${POSTS_URL}/${encodeURIComponent(post.id)}`, {
                method: "DELETE"
            });
            await refreshAllViews();
        } catch (err) {
            console.error("Failed to delete post:", err);
            alert("Could not delete post.");
        }
    });

    newCard.querySelector(".btn-comment-submit").addEventListener("click", async () => {
        const activeId = getActiveUserId();
        if (!activeId) {
            alert("Please log in first before commenting.");
            return;
        }
        const text = commentInput.value.trim();
        if (!text) return;
        try {
            await fetchJson(
                `${COMMENTS_URL}?userId=${encodeURIComponent(activeId)}&postId=${encodeURIComponent(post.id)}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ content: text, text })
                }
            );
            commentInput.value = "";
            await refreshAllViews();
        } catch (err) {
            console.error("Failed to post comment:", err);
            alert("Could not save comment.");
        }
    });

    return newCard;
}

async function loadFeedIfPresent() {
    const feedContainer = document.querySelector(".feed-container");
    const createPostCard = document.querySelector(".create-post-card");
    if (!feedContainer || !createPostCard) return;

    try {
        const [posts, allComments] = await Promise.all([
            fetchJson(POSTS_URL),
            fetchJson(COMMENTS_URL).catch(() => [])
        ]);

        const postList = Array.isArray(posts) ? posts : [];
        const commentList = Array.isArray(allComments) ? allComments : [];

        const uniqueAuthorIds = [
            ...new Set(
                postList
                    .map(p => (typeof p.author === "object" ? p.author?.id : p.authorId))
                    .filter(Boolean)
            )
        ];

        const countsEntries = await Promise.all(
            uniqueAuthorIds.map(async id => [Number(id), await getFollowerCount(id)])
        );
        const followerCounts = Object.fromEntries(countsEntries);

        document.querySelectorAll(".dynamic-post").forEach(el => el.remove());

        [...postList].reverse().forEach(post => {
            const postComments = commentList.filter(c => (c.post?.id ?? c.postId) === post.id);
            const authorId = typeof post.author === "object" ? post.author?.id : post.authorId;
            const count = authorId != null ? (followerCounts[Number(authorId)] ?? 0) : null;
            const card = createPostElement(post, postComments, count);
            createPostCard.after(card);
        });
    } catch (err) {
        console.error("Failed to load feed:", err);
    }
}

async function loadProfileIfPresent(usersCache = null) {
    const profileContainer = document.querySelector(".profile-container") || document.getElementById("profile-view");
    if (!profileContainer) return;

    const activeId = getActiveUserId();
    if (!activeId) return;

    try {
        const [users, posts, followers] = await Promise.all([
            usersCache ? Promise.resolve(usersCache) : fetchJson(USERS_URL).catch(() => []),
            fetchJson(POSTS_URL).catch(() => []),
            fetchJson(`${FOLLOWERS_URL}/${encodeURIComponent(activeId)}`).catch(() => [])
        ]);

        const currentUser = Array.isArray(users)
            ? users.find(u => Number(u.id) === activeId)
            : null;

        const nameEl = document.getElementById("profile-name");
        const emailEl = document.getElementById("profile-email");
        const followerCountEl = document.getElementById("profile-follower-count");
        const followersListEl = document.getElementById("profile-followers-list");
        const userPostsEl = document.getElementById("profile-posts-list");

        if (nameEl) nameEl.textContent = currentUser?.name || `User #${activeId}`;
        if (emailEl) emailEl.textContent = currentUser?.email || "";
        if (followerCountEl) {
            followerCountEl.textContent = String(Array.isArray(followers) ? followers.length : 0);
        }

        if (followersListEl) {
            const list = Array.isArray(followers) ? followers : [];
            followersListEl.innerHTML = list.length
                ? list.map(f => `<li>${escapeHTML(f.follower?.name || `User #${f.follower?.id ?? ""}`)}</li>`).join("")
                : "<li>No followers yet</li>";
        }

        if (userPostsEl) {
            const mine = (Array.isArray(posts) ? posts : []).filter(
                p => Number(p.author?.id ?? p.authorId) === activeId
            );
            userPostsEl.innerHTML = mine.length
                ? mine.map(p => `
                    <div class="card post-card">
                        <p class="post-text">${escapeHTML(p.content)}</p>
                        <span class="post-time">${escapeHTML(formatTimestamp(p.createdAt))}</span>
                    </div>
                `).join("")
                : "<p>No posts by this user yet.</p>";
        }
    } catch (err) {
        console.error("Failed to load profile:", err);
    }
}

function bindAuthForms() {
    const signupForm = document.getElementById("signup-form");
    if (signupForm) {
        signupForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const name = document.getElementById("signup-name")?.value.trim();
            const email = document.getElementById("signup-email")?.value.trim();
            const password = document.getElementById("signup-password")?.value;

            if (!name || !email) {
                alert("Please enter both name and email.");
                return;
            }

            try {
                const payload = password ? { name, email, password } : { name, email };
                const created = await fetchJson(USERS_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
                if (created?.id) {
                    setActiveUserId(created.id);
                }
                alert("Account created! Please log in.");
                window.location.href = "login.html";
            } catch (err) {
                console.error("Signup failed:", err);
                alert("Could not create user. Check required fields on User.");
            }
        });
    }

    const loginForm = document.getElementById("login-form");
    if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const email = document.getElementById("email")?.value.trim().toLowerCase();
            const password = document.getElementById("password")?.value;

            if (!email || !password) {
                alert("Please enter both email and password.");
                return;
            }

            try {
                const users = await fetchJson(USERS_URL);
                const list = Array.isArray(users) ? users : [];
                const matchedUser = list.find(
                    u => String(u.email || "").trim().toLowerCase() === email &&
                         (!u.password || u.password === password)
                );

                if (!matchedUser) {
                    alert("Invalid email or password.");
                    return;
                }

                setActiveUserId(matchedUser.id);
                window.location.href = "feed.html";
            } catch (err) {
                console.error("Login failed:", err);
                alert("Could not reach the server to log in.");
            }
        });
    }
}

async function refreshAllViews() {
    await loadFeedIfPresent();
    await loadProfileIfPresent();
}

document.addEventListener("DOMContentLoaded", async () => {
    bindAuthForms();
    bindLogoutButton();

    const postButton = document.querySelector(".btn-post");
    const postTextarea = document.getElementById("post-content");
    if (postButton && postTextarea) {
        postButton.addEventListener("click", async () => {
            const activeId = getActiveUserId();
            if (!activeId) {
                alert("Please log in first before creating a post.");
                window.location.href = "login.html";
                return;
            }

            const content = postTextarea.value.trim();
            if (!content) {
                alert("Please write something before posting!");
                return;
            }

            try {
                await fetchJson(`${POSTS_URL}?userId=${encodeURIComponent(activeId)}`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ content })
                });
                postTextarea.value = "";
                await refreshAllViews();
            } catch (err) {
                console.error("Failed to create post:", err);
                alert("Could not save post.");
            }
        });
    }

    const users = await loadUsers().catch(() => []);
    await loadFeedIfPresent();
    await loadProfileIfPresent(users);
});

function escapeHTML(str) {
    return String(str).replace(/[&<>'"]/g,
        tag => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[tag] || tag)
    );
}