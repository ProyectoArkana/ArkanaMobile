// ─────────────────────────────────────────────────────────────────────────────
//  A DÓNDE SE CONECTA LA APP
//
//  1) NUBE (Azure): pega aquí la URL que imprime  infra\deploy.ps1  (api_url),
//     por ejemplo 'https://ca-arkana-api.xxxx.eastus2.azurecontainerapps.io'
//     Sin "/" al final. Con esto la app funciona en cualquier red (datos o Wi-Fi).
//
//  2) LOCAL: deja CLOUD_URL vacío y usa HOST:
//     - 'localhost' con el cable USB y  adb reverse tcp:3000 tcp:3000
//     - la IP de tu PC (ipconfig) si el celular está en tu misma red Wi-Fi
// ─────────────────────────────────────────────────────────────────────────────
const CLOUD_URL = 'https://ca-arkana-api.blackbeach-bd3c60dc.eastus2.azurecontainerapps.io';
const HOST = 'localhost';

// TODA la app habla solo con el API Gateway: REST y WebSockets (Socket.IO).
const GATEWAY = CLOUD_URL ? CLOUD_URL.replace(/\/+$/, '') : `http://${HOST}:3000`;

export const API_BASE_URL = `${GATEWAY}/api`;
export const SOCKET_ORIGIN = GATEWAY;
export const QUEUE_SOCKET_PATH = '/ws/queue'; // matchmaking
export const BATTLE_SOCKET_PATH = '/ws/battle'; // batalla