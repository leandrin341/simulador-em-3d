# FEM · Simulador de Electromagnetismo 3D

Laboratorio web interactivo con **20 simuladores 3D en tiempo real** para *Fundamentos de Electromagnetismo* (WebGL + Three.js + gráficos 2D tipo osciloscopio).

- **Demo desplegada:** https://simulador-em-3d.vercel.app

## Módulos incluidos (20)
- **Clases I–IV · Electrostática:** Coulomb/Flujo/Gauss/∇V, Gauss multi-geometría (Esférica, Cilíndrica y Placas), Capacitores con Dieléctrico y Llave, Dipolos 3D, Modelo de Drude y Tierra/Frontera.
- **Clases V–VIII · Magnetismo y FEM:** Fuerza de Lorentz/Motor CC/Helmholtz, Cable Coaxial (Ampère), Faraday–Lenz y Transformador, Histéresis B–H, Rowland/Foucault/Corriente de Desplazamiento, Toroide y Solenoide.
- **Clases IX–XI · Ondas y Líneas:** Cuerda/Frentes/Malus/Adaptador λ/4, Polarización EM y Poynting, Líneas de Transmisión y ROE.
- **Clase XII · Resonancia y Guías:** Resonancia RLC Serie/Paralelo/Tanque LC, Guías de Onda TE/TM y Antena Dipolo λ/2.
- **Clase XIII · Óptica Física y Maxwell:** Efecto Pelicular (Skin), Ley de Snell/Fibra/Prisma, Difracción e Interferencia, Ecuaciones de Maxwell en forma diferencial.

## Cómo usar y desarrollar en otra computadora (con IntelliSense)

1. **Clonar el repositorio:**
   ```bash
   git clone https://github.com/leandrin341/simulador-em-3d.git
   cd simulador-em-3d
   ```
2. **Abrir en VS Code o Antigravity:**
   - El archivo `jsconfig.json` habilita **IntelliSense automático** para todos los archivos en `js/`, `vendor/three.min.js`, `window.EMSim` y tipados `@types/three` (cuando haya conexión).
3. **Levantar servidor local para probar:**
   ```bash
   python -m http.server 8765
   ```
   Y abrir `http://localhost:8765` en el navegador.
