# Network Editor Demo

A demo of the `network-editor` component, with a Spring Boot backend and a React/Vite frontend.

## Requirements

- Java 25 and Maven for the backend.
- Node.js compatible with Vite 8 and npm for the frontend.
- The backend uses `powsybl-diagram` `5.6.0-SNAPSHOT`, which must be built and installed locally from the `cl-sld-metadata-extension` branch (it provides the required IIDM metadata):

  ```bash
  # In the powsybl-diagram clone, on the cl-sld-metadata-extension branch
  mvn install
  ```

- `network-editor` requires `@powsybl/network-viewer-core` `^3.8.0-dev.0`, available on the `cl-sld-viewer-expose-component-library` branch. This version has not yet been published.

## Running the demo

From the repository root, start the backend in one terminal:

```bash
cd network-editor-demo/backend
mvn spring-boot:run
```

Then install the dependencies and start the frontend in a second terminal:

```bash
cd network-editor-demo/frontend
npm install
npm run dev
```

Open the address displayed by Vite (by default `http://localhost:5173`). The backend listens on `http://localhost:8000`; the Vite proxy forwards `/api` requests to it. The frontend uses the local `network-editor` sources directly via the Vite alias, so there is no need to build the component beforehand.
