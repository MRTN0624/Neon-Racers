class DisconnectedScene extends Phaser.Scene {
    constructor() {
        super('DisconnectedScene');
    }

    create() {
        // Capa HTML para bloquear también el formulario de nicknames, si está abierto.
        const previouslyFocused = document.activeElement;
        const overlay = document.createElement('div');
        overlay.className = 'disconnected-overlay';
        overlay.setAttribute('role', 'alertdialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Conexión perdida');
        overlay.tabIndex = -1;
        overlay.innerHTML = '<div><h2>CONEXIÓN PERDIDA</h2><p>Intentando reconectar con el servidor...</p></div>';
        document.body.appendChild(overlay);
        overlay.focus();

        const blockKeys = event => {
            event.preventDefault();
            event.stopImmediatePropagation();
        };
        window.addEventListener('keydown', blockKeys, true);
        window.addEventListener('keyup', blockKeys, true);

        this.events.once('shutdown', () => {
            overlay.remove();
            window.removeEventListener('keydown', blockKeys, true);
            window.removeEventListener('keyup', blockKeys, true);
            if (previouslyFocused && previouslyFocused.isConnected) previouslyFocused.focus();
        });
    }
}
