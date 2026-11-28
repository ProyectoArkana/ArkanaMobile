# Arkana TCG - Aplicación móvil

Aplicación móvil del juego de cartas coleccionables **Arkana TCG**. El jugador escanea cartas físicas con chip **NFC** para desbloquearlas en su colección y para armar su equipo, y combate contra otros jugadores en batallas **1 vs 1** por turnos en tiempo real.

Está desarrollada en **React Native con TypeScript**. El diseño visual, las ilustraciones, las animaciones y los sonidos provienen del prototipo original en Godot (Arkana V3). Toda la lógica del juego vive en el servidor: la aplicación muestra el estado que recibe y envía las acciones del jugador. El backend se encuentra en el repositorio [`arkana-backend`](https://github.com/ProyectoArkana/arkana-backend).

**Estado:** prototipo funcional (MVP) conectado al backend desplegado en Azure. Plataforma objetivo: Android.

---

## Tabla de contenido

1. [Funcionalidades](#funcionalidades)
2. [Arquitectura de la aplicación](#arquitectura-de-la-aplicación)
3. [Tecnologías](#tecnologías)
4. [Requisitos](#requisitos)
5. [Instalación](#instalación)
6. [Conexión con el backend](#conexión-con-el-backend)
7. [Ejecución en desarrollo](#ejecución-en-desarrollo)
8. [Generar el APK](#generar-el-apk)
9. [Sistema visual y recursos](#sistema-visual-y-recursos)
10. [Audio y vibración](#audio-y-vibración)
11. [Animación del combate](#animación-del-combate)
12. [Calidad: lint, tipos y pruebas](#calidad-lint-tipos-y-pruebas)
13. [Estructura del proyecto](#estructura-del-proyecto)
14. [Solución de problemas](#solución-de-problemas)
15. [Flujo de trabajo con Git](#flujo-de-trabajo-con-git)
16. [Limitaciones conocidas y trabajo futuro](#limitaciones-conocidas-y-trabajo-futuro)

---

## Funcionalidades

| Pantalla | Descripción |
|---|---|
| Inicio de sesión y registro | Cuenta de usuario con JWT. El token se guarda cifrado en el almacenamiento seguro del sistema (Keychain o Keystore). |
| Arena (menú principal) | Logo animado, abanico de cartas de la colección del jugador y acceso a todas las funciones. |
| Escanear carta | Lee el chip NFC de una carta física, la valida con el servidor y la desbloquea en la colección. |
| Colección | Catálogo completo: cartas descubiertas a color y las pendientes como silueta. Incluye filtros por elemento, barra de progreso y ficha de detalle. |
| Búsqueda de rival | Cola de emparejamiento en tiempo real, con cronómetro y presentación del enfrentamiento al encontrar rival. |
| Selección de equipo | Escaneo de las 5 cartas de la partida, con ranuras, vista previa y estado del rival. |
| Batalla | Escenario con los personajes animados, barras de vida y maná, escudos, banca, registro de eventos y acciones de atacar, cambiar o escudo. |
| Resultado | Victoria o derrota con el motivo y opción de buscar otra partida. |
| Perfil | Récord, efectividad, rango, historial de duelos y ajustes de música, efectos y vibración. |

---

## Arquitectura de la aplicación

```mermaid
flowchart TB
  subgraph App["Aplicación (React Native)"]
    NAV[Navegación<br/>stack + pestañas]
    SCREENS[Pantallas]
    UI[Kit de interfaz<br/>tema, botones, paneles, fondo]
    BATTLE[Módulo de combate<br/>escenario, efectos, director]
    STORE[Estado de sesión<br/>Zustand + Keychain]
    API[Cliente HTTP<br/>Axios]
    WS[Sockets<br/>Socket.IO]
    NFC[Lector NFC]
    AUDIO[Audio y vibración]
  end
  NAV --> SCREENS
  SCREENS --> UI
  SCREENS --> BATTLE
  SCREENS --> STORE
  SCREENS --> API
  SCREENS --> WS
  SCREENS --> NFC
  SCREENS --> AUDIO
  API -->|HTTPS /api| GW[API Gateway<br/>arkana-backend]
  WS -->|WSS /ws/queue, /ws/battle| GW
```

Principios de diseño:

- **El servidor decide, la aplicación muestra.** La aplicación nunca calcula daño, turnos ni resultados. Envía intenciones (`attack`, `shield`, `switch`) y representa el estado que recibe. Así ningún cliente puede alterar las reglas.
- **Un único punto de entrada.** Todas las peticiones REST y los WebSockets van al API Gateway; la dirección se configura en un solo archivo.
- **Presentación separada de la lógica.** El aspecto visual (tema, recursos y animaciones) está aislado en `src/theme`, `src/components/ui`, `src/components/card` y `src/components/battle`.
- **Recursos empaquetados.** Ilustraciones, fondos, efectos, fuentes y audio viajan dentro de la aplicación; el servidor solo envía el identificador del arte (`art` o `slug`).

---

## Tecnologías

| Área | Tecnología | Motivo |
|---|---|---|
| Framework | React Native 0.87 (nueva arquitectura) y React 19 | Una base de código para Android, con acceso a NFC y a componentes nativos. |
| Lenguaje | TypeScript | Tipos compartidos con el contrato del servidor (`MatchView`, `CatalogCard`). |
| Navegación | React Navigation 7 (native-stack y bottom-tabs) | Transiciones nativas y barra de pestañas personalizada. |
| Estado | Zustand | Estado global mínimo (sesión y ajustes) sin código repetitivo. |
| HTTP | Axios | Interceptores para adjuntar el JWT y manejar errores. |
| Tiempo real | socket.io-client | Emparejamiento y combate en vivo, con reconexión automática. |
| NFC | react-native-nfc-manager | Lectura del UID de los chips de las cartas. |
| Almacenamiento seguro | react-native-keychain | Token y ajustes guardados cifrados. |
| Gráficos | react-native-svg y la API Animated | Brillos, marcos, anillos y animaciones con el controlador nativo, sin dependencias adicionales. |
| Audio | react-native-sound | Música de fondo y efectos del prototipo original. |

---

## Requisitos

| Herramienta | Versión | Uso |
|---|---|---|
| Node.js | 22 o superior | Metro y dependencias. |
| JDK | 17 a 21 (se recomienda el que incluye Android Studio) | Compilación con Gradle. |
| Android Studio y Android SDK | SDK Platform 36 o superior | Herramientas de compilación y `adb`. |
| Dispositivo Android con NFC | Android 7.0 (API 24) o superior | El emulador no puede leer chips NFC. |

Variables de entorno necesarias en Windows (PowerShell):

```powershell
[Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Android\Android Studio\jbr", "User")
[Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
```

Después de definirlas hay que abrir una terminal nueva. El comando `npx react-native doctor` verifica el entorno.

---

## Instalación

```bash
# 1. Clonar el repositorio
git clone https://github.com/ProyectoArkana/ArkanaMobile.git
cd ArkanaMobile

# 2. Instalar dependencias
npm install

# 3. Enlazar las fuentes tipográficas (una sola vez, o cuando cambien)
npx react-native-asset

# 4. Comprobar que el teléfono está conectado y autorizado
adb devices
```

El teléfono debe aparecer con el estado `device`. Si aparece como `unauthorized`, hay que aceptar el mensaje de depuración USB en el teléfono.

---

## Conexión con el backend

La dirección del servidor se define en `src/api/config.ts`:

```ts
const CLOUD_URL = 'https://ca-arkana-api.<entorno>.eastus2.azurecontainerapps.io';
const HOST = 'localhost';
```

| Escenario | Configuración | Requisito |
|---|---|---|
| Servidor en Azure (recomendado) | `CLOUD_URL` con la URL que imprime el despliegue del backend | Ninguno: funciona con cualquier red, Wi-Fi o datos móviles. |
| Servidor local por USB | `CLOUD_URL = ''` y `HOST = 'localhost'` | `adb reverse tcp:3000 tcp:3000` |
| Servidor local por Wi-Fi | `CLOUD_URL = ''` y `HOST` con la IP de la computadora | Misma red y puerto 3000 permitido en el firewall. |

La URL va sin `/` al final. La aplicación agrega `/api` para REST y `/ws/queue` y `/ws/battle` para los WebSockets.

---

## Ejecución en desarrollo

```bash
# Terminal 1: servidor de desarrollo (Metro)
npm start

# Terminal 2: compilar e instalar en el teléfono conectado
npm run android
```

Al usar el servidor local por USB, hay que crear los túneles cada vez que se conecta el cable:

```bash
adb reverse tcp:8081 tcp:8081   # Metro
adb reverse tcp:3000 tcp:3000   # backend local
```

Para recargar la aplicación sin compilar, presiona `r` en la terminal de Metro. Para limpiar la caché de Metro, usa `npm start -- --reset-cache`.

### Recorrido de prueba completo

1. Registrar una cuenta e iniciar sesión.
2. Escanear una carta física: aparece en Colección como descubierta.
3. En dos teléfonos con cuentas distintas, elegir **Buscar duelo**.
4. Escanear 5 cartas en cada teléfono. Una misma carta física puede repetirse hasta el límite que define el servidor.
5. Combatir hasta que un jugador quede sin cartas y comprobar el resultado en Perfil.

---

## Generar el APK

```powershell
cd android
.\gradlew.bat clean
.\gradlew.bat assembleRelease
```

En macOS y Linux se usa `./gradlew` en lugar de `.\gradlew.bat`.

El archivo queda en `android/app/build/outputs/apk/release/app-release.apk`. El APK incluye el código y todos los recursos, por lo que no necesita Metro. Para instalarlo:

```bash
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

Si el teléfono tiene instalada la versión de desarrollo, primero hay que desinstalarla con `adb uninstall com.arkanamobile`. El APK también puede enviarse al teléfono e instalarse habilitando la instalación de aplicaciones de origen desconocido.

El APK se firma con la llave de depuración del proyecto. Sirve para distribuirlo entre el equipo y los evaluadores, pero no para Google Play, que requiere una llave de publicación propia.

---

## Sistema visual y recursos

El diseño se migró del prototipo en Godot (Arkana V3) conservando su paleta, su tipografía y sus texturas.

| Recurso | Ubicación | Detalle |
|---|---|---|
| Tema | `src/theme/index.ts` | Paleta (dorado, violeta y texto), colores por rareza y por elemento, tipografías DejaVu y texturas de botones. |
| Kit de interfaz | `src/components/ui/` | Botones y paneles con escalado 9-slice, textos con contorno, campos, barras de vida, escudos, logo, abanico de cartas y barra de pestañas. |
| Fondo | `src/components/ui/CosmicBackground.tsx` | Un único fondo persistente para toda la aplicación, con deriva, motas de luz y estrellas. Los tres fondos se cargan una sola vez. |
| Carta | `src/components/CardView.tsx` | Marco por rareza, luz que recorre el borde, brillo holográfico, chispas, respiración de la ilustración y versión compacta. |
| Ilustraciones | `src/assets/cards/art` y `src/assets/cards/fx` | 33 ilustraciones y sus capas (personaje recortado y aura) para el escenario de combate. |
| Datos visuales | `src/assets/cards/anim.json` y `meta.json` | Color del aura por personaje y nombres para la decoración de menús. |
| Fuentes | `src/assets/fonts` | DejaVu Serif y Sans, enlazadas con `react-native.config.js`. |
| Ícono | `android/app/src/main/res/mipmap-*` | Ícono cuadrado, redondo y adaptativo en todas las densidades. |

Las imágenes usan medidas fijas en dp para que Android no las dibuje a su tamaño original. El script `tools/copy_assets.py` regenera los recursos a partir del proyecto de Godot.

---

## Audio y vibración

| Elemento | Detalle |
|---|---|
| Música | Pista de menú y pista de batalla, con fundido al cambiar. Se pausa al salir de la aplicación. |
| Efectos | 13 efectos del prototipo: clic, aparición de carta, ataque, golpe, escudo, turno, victoria y derrota, entre otros. |
| Vibración | Pulsos cortos en golpes, escaneos y eventos importantes. Requiere el permiso `VIBRATE`, ya declarado en el manifiesto. |
| Ajustes | Perfil permite activar o desactivar música, efectos y vibración; la preferencia se guarda en el almacenamiento seguro. |

El código está en `src/audio/`. Los archivos de audio están en MP3, un formato compatible con Android e iOS.

---

## Animación del combate

El combate se anima a partir del estado que envía el servidor, sin repetir ningún cálculo de reglas:

1. `src/components/battle/battleScript.ts` lee las líneas nuevas del registro de la partida y las convierte en eventos visuales: entrada, ataque, bloqueo, cambio, fuera de combate y turno sin acciones. Cuando ambos jugadores usan la misma carta y el texto es ambiguo, elige la interpretación que reproduce exactamente la vida enviada por el servidor.
2. `useBattleDirector.ts` reproduce esos eventos en orden y actualiza la vida y la carta activa en el momento de cada impacto.
3. `StageCharacter.tsx` anima a los personajes (entrada, embestida, golpe, escudo, carga y caída) y `FxLayer.tsx` dibuja los efectos: destellos, anillos, cortes, chispas y números flotantes.

La traducción del registro a eventos se validó con miles de partidas simuladas en el motor real del servidor; en todas, el estado animado coincidió con el del servidor.

---

## Calidad: lint, tipos y pruebas

```bash
npm run lint          # ESLint
npx tsc --noEmit      # verificación de tipos
npm test              # Jest
```

La prueba de Jest renderiza la aplicación completa. `jest.setup.js` simula los módulos nativos (NFC, Keychain, audio y áreas seguras) y `jest.config.js` sustituye los archivos de audio y fuentes.

La integración continua con GitHub Actions (`.github/workflows/ci.yml`) ejecuta lint, verificación de tipos y pruebas con cobertura en cada push y en cada Pull Request hacia `main` y `develop`. El reporte de cobertura queda como artefacto del pipeline.

---

## Estructura del proyecto

```
ArkanaMobile/
├── App.tsx                         # Punto de entrada: proveedores, audio y navegación
├── android/                        # Proyecto nativo Android (manifiesto, íconos, Gradle)
├── __tests__/                      # Pruebas de Jest
├── __mocks__/                      # Sustitutos de archivos binarios para Jest
├── tools/
│   └── copy_assets.py              # Migración de recursos desde Godot
└── src/
    ├── api/                        # Configuración del servidor, cliente Axios y errores
    ├── assets/                     # Ilustraciones, interfaz, fondos, efectos, fuentes y audio
    ├── audio/                      # Música, efectos, vibración y ajustes
    ├── components/
    │   ├── CardView.tsx            # Carta completa y compacta
    │   ├── card/                   # Efectos de la carta
    │   ├── ui/                     # Kit de interfaz, fondo y barra de pestañas
    │   └── battle/                 # Escenario, personajes, efectos y director de combate
    ├── hooks/                      # useMatchSocket (conexión de batalla)
    ├── navigation/                 # Navegador principal y tipos de rutas
    ├── screens/                    # Pantallas
    │   └── match/                  # Selección de equipo y batalla
    ├── services/                   # Lector NFC
    ├── store/                      # Sesión de usuario (Zustand)
    ├── theme/                      # Paleta, tipografía y texturas
    └── types/                      # Tipos del catálogo y de la partida
```

---

## Solución de problemas

| Síntoma | Causa y solución |
|---|---|
| "No se pudo conectar al servidor" | La URL de `config.ts` es incorrecta o el servidor no responde. Abrir `<URL>/health` en el navegador del teléfono. Con servidor local por USB, ejecutar `adb reverse tcp:3000 tcp:3000`. |
| "Unable to load script" | Metro no está activo o falta el túnel: `adb reverse tcp:8081 tcp:8081` y recargar. |
| `Gradle requires JVM 17 or later` | `JAVA_HOME` apunta a una versión anterior. Configurarlo con el JDK de Android Studio (sección Requisitos). |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Hay otra versión instalada con distinta firma. Desinstalarla con `adb uninstall com.arkanamobile`. |
| Las fuentes no cambian | Ejecutar `npx react-native-asset` y volver a compilar con `npm run android`. |
| No suena el audio | Revisar los ajustes en Perfil y el volumen multimedia del teléfono. Tras instalar dependencias nativas hay que recompilar. |
| La carta no se reconoce al escanear | El chip no está registrado en el servidor. Registrarlo con `npm run tag:register` en el backend. |
| El ícono no se actualiza | El sistema conserva el ícono anterior en caché. Desinstalar la aplicación y volver a instalarla. |

---

## Flujo de trabajo con Git

- `main`: versión estable.
- `develop`: rama de integración.
- Ramas de trabajo y de pruebas de integración continua (`ci/...`, `feat/...`, `fix/...`), integradas mediante Pull Request.

Los mensajes de commit siguen la convención [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/): `feat:`, `fix:`, `refactor:`, `style:`, `test:`, `docs:`, `build:`, `ci:` y `chore:`.

---

## Limitaciones conocidas y trabajo futuro

| Limitación | Mejora propuesta |
|---|---|
| Solo se ha probado en Android. | Validar en iOS (permisos NFC, firma y audio). |
| El APK usa la firma de depuración. | Crear una llave de publicación y generar un App Bundle para Google Play. |
| La URL del servidor se define en el código. | Leerla de variables de compilación por entorno (desarrollo y producción). |
| Una partida en curso se pierde si el servidor se reinicia. | Persistir el estado de la partida en el backend (Redis). |
| La prueba automatizada solo verifica que la aplicación renderiza. | Pruebas de componentes para la carta, el director de combate y las pantallas principales. |
