import '@fontsource-variable/rubik'
import '@fontsource/rubik-mono-one'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { Provider } from "react-redux";
import { store } from "./state/store.js";
import { BrowserRouter } from "react-router-dom";
import { basename$ } from './state/streams.js';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter basename={basename$()}>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
)
