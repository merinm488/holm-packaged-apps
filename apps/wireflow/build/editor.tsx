import { createRoot } from "react-dom/client";
import "@/app/globals.css";
import Editor from "@/components/editor/flow-editor";

createRoot(document.getElementById("root")!).render(<Editor />);
