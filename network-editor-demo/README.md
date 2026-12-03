# Network Editor Demo — GridSuite backend

A demo of the `network-editor` component: a React/Vite frontend displays the single-line diagram of a voltage level and
lets the user edit it; the change set produced by the component is sent to a Spring Boot backend, which applies it to
the network in memory with `gridsuite-network-modification` and redraws the diagram.

## Dependencies

| Dependency | Version | Where it comes from |
|---|---|---|
| Java + Maven | 25 | Backend (Spring Boot 3.5, PowSyBl core 7.3.0) |
| Node.js + npm | recent LTS | Frontend (React 19, Vite 8) and component |
| `powsybl-single-line-diagram-core` | `5.6.0-SNAPSHOT` | Branch `cl-sld-metadata-extension` of [powsybl-diagram](https://github.com/powsybl/powsybl-diagram): adds the IIDM node to the diagram metadata. Not published, build it locally. |
| `gridsuite-network-modification` | `2.1.0-SNAPSHOT` | Branch `network-editor` of [clementleclercRTE/network-modification](https://github.com/clementleclercRTE/network-modification): adds the `EQUIPMENT_RENAME`, `SWITCH_CREATION` and `BUSBAR_CREATION` modifications. Not published, build it locally. |
| `@powsybl/network-viewer-core` | `3.8.0-dev.0` | Branch `cl-sld-viewer-expose-component-library` of [powsybl-network-viewer](https://github.com/powsybl/powsybl-network-viewer): exposes the diagram component library. Not published, build it locally. |

The component (`network-editor/`) links `@powsybl/network-viewer-core` with the relative path
`file:../../../powsybl/powsybl-network-viewer/packages/network-viewer-core`. Clone `powsybl-network-viewer` at that
location, or change the path in `network-editor/package.json`.

## Setup (once)

```bash
# powsybl-diagram: installs 5.6.0-SNAPSHOT in the local Maven repository
git clone -b cl-sld-metadata-extension https://github.com/powsybl/powsybl-diagram.git
(cd powsybl-diagram && mvn install -DskipTests)

# network-modification: installs gridsuite-network-modification 2.1.0-SNAPSHOT
git clone -b network-editor https://github.com/clementleclercRTE/network-modification.git
(cd network-modification && mvn install -DskipTests)

# powsybl-network-viewer: builds network-viewer-core into dist/
git clone -b cl-sld-viewer-expose-component-library https://github.com/powsybl/powsybl-network-viewer.git
(cd powsybl-network-viewer && npm install && npm run build -w @powsybl/network-viewer-core)

# component, from the root of this repository: links network-viewer-core
(cd network-editor && npm install)
```

## Running the demo

Backend, from the root of this repository (listens on `http://localhost:8000`):

```bash
cd network-editor-demo/backend
mvn spring-boot:run
```

Frontend, in a second terminal:

```bash
cd network-editor-demo/frontend
npm install
npm run dev
```

Open the address displayed by Vite (by default `http://localhost:5173`). The Vite proxy forwards `/api` requests to the
backend. The frontend compiles the component directly from `network-editor/src` (Vite alias), so there is no need to
build the component.
