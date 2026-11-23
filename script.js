// Wait until the HTML document is fully loaded before running code
document.addEventListener("DOMContentLoaded", () => {
    
    // 1. Select the Post button and the textarea
    const postButton = document.querySelector(".btn-post");                 // Finds the first element with class 'btn-post' and stores it
    const postTextarea = document.getElementById("post-content");           // Finds the input text area element by its unique ID
    const feedContainer = document.querySelector(".feed-container");        // Finds the main feed container element

    // 2. Check if the elements exist on the page to avoid errors
    if (!postButton || !postTextarea) return;                               // Stops the script early if required elements aren't found

    // 3. Listen for clicks on the Post button
    postButton.addEventListener("click", () => {                            // Listens for a mouse click event on the post button
        const content = postTextarea.value.trim();                          // Grabs typed text and strips whitespace from both ends

        // Prevent posting empty text
        if (content === "") {                                               // Checks if the cleaned text string is empty
            alert("Please write something before posting!");                // Displays a popup warning message to the user
            return;                                                         // Exits the function early so no post is created
        }

        // 4. Dynamically create a new post card element
        const newCard = document.createElement("div");                      // Creates a brand-new <div> element in browser memory
        newCard.classList.add("card", "post-card");                         // Assigns your existing CSS design classes to the new div

        // Set the inner HTML structure of the post card using template literals
        newCard.innerHTML = `                                              
            <div class="post-header">
                <div>
                    <h4 class="post-author">Jane Doe</h4>
                    <span class="post-time">Just now</span>
                </div>
                <button class="btn-delete" title="Delete Post">&times;</button>
            </div>
            <p class="post-text">${escapeHTML(content)}</p>
            <hr class="post-divider">
            <div class="post-actions">
                <button type="button" class="btn-action">Like</button>
                <button type="button" class="btn-action">Comment</button>
            </div>
        `;                                                                  // Fills the new card with the full HTML layout for a post

        // 5. Inject the new card right below the create-post box in the feed
        const createPostCard = document.querySelector(".create-post-card"); // Locates the box used for writing new posts
        createPostCard.after(newCard);                                      // Inserts the new post card directly underneath that box

        // 6. Clear the textarea input box
        postTextarea.value = "";                                            // Clears out the text box so it's ready for the next post

        // 7. Wire up the delete button for this new card
        const deleteBtn = newCard.querySelector(".btn-delete");             // Finds the delete button inside this specific new card
        deleteBtn.addEventListener("click", () => {                         // Listens for clicks specifically on this delete button
            newCard.remove();                                               // Removes/deletes the entire post card from the webpage
        });
    });

});

// Helper function to prevent malicious HTML injection (XSS safety)
function escapeHTML(str) {                                                  // Defines a function to sanitize user-submitted text
    return str.replace(/[&<>'"]/g,                                          // Finds special characters that could break HTML or run scripts
        tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag) // Converts them into safe harmless text entities
    );
}