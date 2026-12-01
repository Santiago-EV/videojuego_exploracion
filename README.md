# Ecos del Horizonte Magnético — Prototipo 3D

Prototipo funcional de aventura, plataformas, exploración y supervivencia en 3D construido con **Three.js**, **HTML**, **CSS** y **JavaScript modular (ES6)**.

## Requisitos para ejecutar en navegador

Los navegadores modernos requieren servir módulos ES6 mediante un servidor HTTP local (evita errores CORS de `file://`).

Desde la carpeta del proyecto (`videojuego`), inicia un servidor local con Python:

```bash
python -m http.server 8080
```

Luego abre en tu navegador:
`http://localhost:8080`

## Estructura del proyecto

```
videojuego/
├── index.html                    # Entrada HTML + Import Map de Three.js
├── css/styles.css                # Interfaz HUD, menús, inventario y tarjetas
└── js/
    ├── main.js                   # Bucle principal y orquestación de sistemas
    ├── core/
    │   ├── Constants.js          # Armas, recursos, recetas, habilidades y niveles
    │   ├── AudioManager.js       # Audio procedural Web Audio API
    │   ├── InputManager.js       # Teclado, ratón y Pointer Lock
    │   ├── SaveSystem.js         # Guardado y carga en localStorage
    │   └── TextureFactory.js     # Texturas procedurales en Canvas2D
    ├── player/
    │   ├── PlayerController.js   # Física 3D, salto, agachado, escalada, 1ª/3ª vista
    │   ├── InventorySystem.js    # Herramientas 1-5, botiquín 6 y crafteo
    │   └── ProgressionSystem.js  # Salud, energía, XP, niveles y habilidades
    ├── combat/
    │   ├── CombatSystem.js       # Combate cuerpo a cuerpo, arco y uso de herramientas
    │   └── EnemyManager.js       # IA de fauna salvaje, guardianes y Jefe Final
    ├── world/
    │   ├── LevelManager.js       # Constructor de entorno y colisiones
    │   ├── Interactables.js      # Recursos, hogueras, puzles, reliquias y portales
    │   ├── ParticleSystem.js     # Lluvia, esporas, polvo y partículas magnéticas
    │   └── levels/
    │       ├── Level1Coast.js    # Nivel 1: Costa del Naufragio + Tutorial
    │       ├── Level2Jungle.js   # Nivel 2: Selva de los Ecos
    │       ├── Level3Ruins.js    # Nivel 3: Ruinas Enterradas
    │       ├── Level4Mountain.js # Nivel 4: Montaña del Vigía
    │       └── Level5Core.js     # Nivel 5: El Núcleo de la Isla + Jefe Final
    └── ui/
        ├── HUDManager.js         # Brújula, vitales, objetivos, tutorial y hotbar
        └── MenuManager.js        # Título, Inventario/Habilidades, Pausa y Victoria
```

## Controles

- **Flechas direccionales (o WASD):** Movimiento
- **Ratón + Clic izquierdo sobre el lienzo:** Cámara libre y atacar / usar herramienta
- **Barra espaciadora:** Saltar / Impulso al escalar
- **Shift:** Correr
- **Ctrl o Z:** Agacharse (sigilo y paso bajo)
- **C:** Alternar entre 3ª y 1ª persona
- **E:** Interactuar (recolectar, hogueras, braseros, reliquias, portales)
- **1–5:** Cambiar arma o herramienta (`1` Cuchillo, `2` Lanza, `3` Arco, `4` Antorcha, `5` Pico)
- **6 o Q:** Usar Botiquín
- **I o Tab:** Inventario, Fabricación, Habilidades y Diario
- **ESC:** Menú de Pausa y Guardado/Carga local
