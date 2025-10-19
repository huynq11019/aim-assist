import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("aimCoach", {
  getVersion: (): Promise<string> => ipcRenderer.invoke("get-app-version"),
});
