# ⚾ MLBET: Plataforma Cuantitativa de Apuestas MLB

MLBET es una aplicación web avanzada de analítica deportiva diseñada para predecir, modelar y encontrar valor matemático ("Edge") en los mercados de apuestas de la Major League Baseball (MLB). 

A diferencia de los pronósticos tradicionales basados en "corazonadas" o estadísticas superficiales, MLBET opera como un fondo de inversión cuantitativo: procesa datos crudos, ejecuta modelos estadísticos rigurosos, y busca deficiencias en las líneas que ofrece el casino.

---

## ⚙️ ¿Cómo Funciona el Cerebro Matemático?

El motor de MLBET (ubicado en `js/models.js`) no consulta a las casas de apuestas para predecir un partido. Opera de manera aislada utilizando tres modelos principales que convergen en una predicción compuesta:

### 1. Modelo de Poisson (Carreras Esperadas)
El modelo de Poisson calcula la distribución de probabilidad exacta de cuántas carreras anotará cada equipo.
* **Métricas que evalúa:** 
  * Pitcheo abridor (ERA, FIP, xFIP).
  * Desempeño del Bullpen (relevistas).
  * Poder ofensivo del equipo (wOBA, OPS contra lanzadores zurdos/derechos).
  * *Park Factors* (Estadística de si el estadio favorece al bateo o al pitcheo, como Coors Field vs Petco Park).
  * Clima y Viento.
* **Resultado:** Calcula la probabilidad exacta de Totales (Over/Under), Run Lines (-1.5 / +1.5) y desempeños por entrada (Primeras 5 entradas, 1ra Entrada NRFI/YRFI).

### 2. Rating Elo (Momentum y Racha)
Un sistema de clasificación dinámico heredado del ajedrez. 
* Los equipos ganan o pierden puntos después de cada partido basándose en la dificultad de su oponente. Vencer a los Yankees de visita otorga más puntos que vencer a los White Sox en casa.
* Evalúa la inercia, la racha ganadora y el factor anímico.

### 3. Machine Learning (Base de Datos Histórica)
El sistema incluye un módulo de IA que aprende de los errores pasados.
* Todos los días, el sistema descarga los resultados reales de los partidos que predijo el día anterior y los compara contra su predicción.
* Guarda los aciertos y errores en **Firebase Firestore** de manera persistente.
* Si el modelo de Poisson está fallando recurrentemente, el algoritmo de Machine Learning ajusta automáticamente los *pesos* del sistema para darle más importancia al Rating Elo o a otros factores.

---

## 💰 El Motor de Apuestas y "Edge"

Una vez que el modelo estadístico puro (Independiente) arroja una probabilidad (ej. "Los Dodgers tienen un 60% de ganar"), esa información pasa al orquestador `js/recommendations.js`, el cual hace lo siguiente:

1. **Lectura del Mercado (El Casino):** Se conecta a una API de cuotas en tiempo real (ej. Las Vegas, Pinnacle) para ver cuánto paga el casino.
2. **De-Vigging (Quitar la comisión):** Los casinos incluyen un "Vig" o "Juice" (comisión) en sus cuotas. MLBET aplica fórmulas matemáticas para purgar esa comisión y descubrir la *probabilidad real implícita* que el casino le asigna al evento.
3. **Cálculo del Edge (La Ventaja):** 
   `Edge = Probabilidad del Modelo - Probabilidad Real del Casino`
   Si el casino paga una cuota que implica un 52% de éxito, y nuestro modelo dicta un 60% de éxito, tenemos un **Edge positivo del +8%**. Solo las apuestas con Edge positivo reciben la etiqueta de "Recomendadas".

---

## 🧠 Gestión de Riesgo y Tipos de Apuesta

MLBET no solo te dice *a qué* apostar, sino *cuánto* y *cómo* apostar.

### Criterio de Kelly (Gestión de Banca)
El sistema incluye una implementación fraccional (15%) del Criterio de Kelly. En base al tamaño de tu cuenta (Bankroll), el algoritmo te indicará exactamente qué porcentaje o cantidad en dólares de tu capital debes arriesgar. A mayor "Edge" (Ventaja matemática), mayor será la cantidad recomendada a invertir, blindando tu cuenta contra la bancarrota.

### El Motor de Parlays
MLBET incluye un creador inteligente de jugadas combinadas con reglas de seguridad institucional:
* **Parlays VIP Estándar:** Cruza las apuestas individuales más seguras (Probabilidad > 55% + Value positivo).
* **El Seguro (Banker):** Cruza las 2 jugadas de mayor probabilidad absoluta de todo el día (> 65%).
* **Same Game Parlays (SGP):** Para burlar las restricciones de los casinos que prohíben apostar eventos cortos de forma individual (como las Bajas de 1ra Entrada / NRFI), el sistema construye SGPs inteligentes. Junta la 1ra entrada con un Over de juego completo o el Run Line de ese mismo partido, disparando las cuotas y permitiéndote jugarlo legalmente en el casino.

---

## 💻 Arquitectura Tecnológica

* **Frontend:** HTML5, CSS Puro, JavaScript Vainilla (Diseño oscuro tipo Glassmorphism).
* **Backend State:** Aplicación Client-Side (PWA). No requiere servidor intermedio Node.js pesado para funcionar; la lógica corre directamente en el navegador.
* **Base de Datos Persistente:** Firebase (Cloud Firestore).
* **APIs Externas:**
  * `statsapi.mlb.com`: Provee los datos crudos, lanzadores probables, clima y estadios oficiales directamente de la MLB.
  * API de Cuotas de Mercado: Provee líneas americanas y decimales en tiempo real.

### Componentes de Código
* `app.js`: Cerebro central que orquesta el arranque, el ciclo de vida de la página y el entrenamiento de Machine Learning.
* `api.js`: Wrappers y conectores (Fetch) para obtener información del exterior.
* `models.js`: El laboratorio cuántico (Matemáticas, Distribuciones de Poisson, Criterio de Kelly, Logística de IA).
* `recommendations.js`: El departamento de trading financiero (Decide qué comprar, qué ignorar, cómo construir Parlays y detectar Edges).
* `firebase-db.js`: Administra la conexión segura vía WebSocket con Google Cloud para guardar historiales predictivos.
* `ui.js`: Controladores del DOM, animaciones y renderizado de tarjetas.
