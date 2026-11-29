import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Live from "./pages/Live";
import History from "./pages/History";
import Programs from "./pages/Programs";
import About from "./pages/About";
import Navbar from "./components/Navbar";

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Live />} />
            <Route path="/historique" element={<History />} />
            <Route path="/programmes" element={<Programs />} />
            <Route path="/a-propos" element={<About />} />
          </Routes>
        </main>
        <ToastContainer position="bottom-right" />
      </div>
    </BrowserRouter>
  );
}

export default App;
