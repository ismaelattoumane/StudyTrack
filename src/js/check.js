const popup = document.getElementById("popup");

function show(text, status) {
    popup.innerText = text;

    popup.className = 'popup show ${status}';

    setTimeout(() => {
        popup.classList.remove('show');
    }, 3000);
}

window.onoffline = () => show("Vous etes hors-ligne!", "offline");

window.ononline = () => show("Vous etes en ligne!", "online");