# La Gomería · Frontend (React 19)

Back office de Compras y Stock. Solo frontend, con datos simulados en memoria (sin backend).
Pantallas: **Maestros**, **Recetas**, **Compras** (desde el Figma) **Ventas** (importar Excel o planilla propia, carga manual, productos sin receta) y **Stock** (stock actual, movimientos, producción de sub-recetas, mermas y consumo interno, inventario físico). El resto del menú tiene pantalla provisoria.

## Docker
```bash
docker compose --profile dev up --build dev   # desarrollo con hot reload -> http://localhost:5173
```
```bash
docker compose up --build web                 # producción (nginx)        -> http://localhost:8080
```

## Sin Docker
```bash
npm install && npm run dev
```
