---
name: responsive-cards-to-table
description: Paridad funcional y ergonomía responsive para DDC: tarjetas táctiles (>=44px, sin overflow horizontal) en móvil (<768px) y tabla densa + panel/vista de detalle en escritorio (>=1024px).
---

# Responsive Cards-to-Table (DDC)

Guía normativa para garantizar paridad funcional total entre la experiencia de campo en móvil (`< 768px`) y la operación técnica en escritorio (`>= 1024px`) en DDC (Delegación de Construcción).

## Reglas Obligatorias

### 1. Breakpoints y Layout
- **Móvil (`< 768px`)**:
  - Navegación inferior fija (`bottom navigation`) con targets táctiles `>= 44x44px` (`min-h-[44px] min-w-[44px]`).
  - Barra superior compacta con marca DDC, selector de frente/obra activo y CTA primario `+ Inspección` accesible con el pulgar.
  - **Prohibido** renderizar tablas horizontales que rompan el viewport (`scrollWidth <= clientWidth` estricto en `390x844`).
  - Todas las colecciones (Inspecciones, Ensayos, RNC, Certificados, Alertas) se renderizan como **tarjetas táctiles** verticales con jerarquía clara: folio/código, descripción/elemento, frente/ubicación, estado semántico (icono + etiqueta textual) y acción de detalle/transición.
- **Escritorio (`>= 1024px`)**:
  - Sidebar izquierdo oscuro (`#121212` / `#18181b`) con secciones agrupadas: Operación en Obra, Control Técnico, Gestión y Reportes, Configuración.
  - Barra superior con contexto de obra activa, acciones globales (`Descargar Reporte PDF`, `+ Registrar Inspección`) y perfil del usuario autenticado.
  - **Tablas densas** con encabezados `scope="col"`, filtros por estado/tipo/frente, búsqueda y **panel o vista de detalle** que nunca oculta acciones críticas (transicionar estado, capturar ensayo, abrir RNC, emitir certificado).

### 2. Paridad Funcional
- Toda acción disponible en una fila de tabla en escritorio DEBE estar disponible en su tarjeta equivalente en móvil.
- Los estados vacíos (`0` registros) deben mostrarse de forma limpia en ambos viewports con un CTA directo para crear el primer registro real (Regla Cero Datos Demo).
- Las insignias de estado nunca deben depender solo del color: siempre combinan icono/punto semántico, texto legible y contraste WCAG AA (`>= 4.5:1`).

### 3. Checklist de Verificación (Playwright + WCAG)
- [ ] En `390x844`: `document.documentElement.scrollWidth <= window.innerWidth` en todas las rutas.
- [ ] En `390x844`: `table` oculta (`hidden lg:block`) y lista de tarjetas visible (`lg:hidden`).
- [ ] En `1440x900`: sidebar visible (`lg:flex`), tabla visible (`lg:block`) y barra inferior móvil oculta (`lg:hidden`).
- [ ] Todos los botones, enlaces de navegación e inputs cumplen altura/área mínima táctil `>= 44px`.
- [ ] Foco visible (`focus-visible:ring-2 focus-visible:ring-orange-500`) en todos los controles interactivos.
