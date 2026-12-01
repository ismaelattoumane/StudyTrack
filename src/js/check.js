const popup = document.getElementById("popup");

function show(text, status) {
    popup.innerText = text;

    popup.className = `popup show ${status}`;

    setTimeout(() => {
        popup.classList.remove("show");
    }, 3000);
}

window.addEventListener("offline", () => {
    show("Vous êtes hors ligne !", "offline");
});

window.addEventListener("online", () => {
    show("Vous êtes en ligne !", "online");
});