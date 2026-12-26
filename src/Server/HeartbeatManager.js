class HeartbeatManager {
  constructor(ID) {
    this.playerID = ID;
  }
  async sendHeartbeat() {

    if (this.sending || !this.playerID) return;

    this.sending = true;

    try {

      const response = await fetch("/player",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            ID: this.playerID
          })
        }
      );

      this.updateConnection(response.ok);

    } catch (error) {

      this.updateConnection(false);

    } finally {
      this.sending = false;
    }
  }

  async updateConnection(status) {

    if (status === true) return;

    else {
      //desconecta al jugador
      await fetch('/player', {
        method: 'DELETE',
      });
      const estado = document.getElementById("estadoConexion");
      estado.textContent = "DESCONECTADO";
      estado.className = "desconectado";
      clearInterval(window.heartbeatInterval);
    }
  }

  async heartbeatChecker() {
    const response = await fetch('/player/heartbeat');

    const lastHeartbeat = await response.json();

    const newDate = Date.now();

    const difference = newDate - lastHeartbeat.lastHeartbeat;

    /*
    console.log(newDate);
    console.log(lastHeartbeat.lastHeartbeat);
    console.log(difference);*/

    if (difference > 5000) {
      this.updateConnection(false);
    }
  }
}

