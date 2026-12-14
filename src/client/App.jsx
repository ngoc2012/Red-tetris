import { Lobby } from "./pages/Lobby.jsx";
import { Game } from "./pages/Game.jsx";
import { History } from "./pages/History.jsx";
import { Routes, Route } from "react-router-dom";
import { NotFound } from "./pages/NotFound.jsx";
import { useHashUrl } from "./hooks/useHashUrl.js";


function App() {
  useHashUrl();
  return (
    <Routes>
      <Route path='/' element={<Lobby />} />
      <Route path='/:roomid/:name' element={<Game />} />
      <Route path='/history' element={<History />} />
      <Route path='*' element={<NotFound />} />
    </Routes>
  )
}

export default App
