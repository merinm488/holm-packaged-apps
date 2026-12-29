import { showMessageBox } from "./msgbox.js";
export function show_help() {
  showMessageBox({ title: "JS Paint help", message: "Use the tools and colors to draw. Open and save device files from the File menu, or sign in to use a private PNG library. Visit the JS Paint project from Help → About Paint for more information.", iconID: "info" });
}
