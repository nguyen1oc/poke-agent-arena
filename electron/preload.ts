// Cầu nối tối thiểu (sandbox): chỉ 4 hàm, dữ liệu đi qua IPC đã được main kiểm tra.
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('arenaBridge', {
  cmd: (c: unknown) => ipcRenderer.invoke('arena:cmd', c),
  onEvents: (cb: (e: unknown) => void) => { ipcRenderer.on('arena:events', (_e, d) => cb(d)); },
  onStatus: (cb: (on: boolean) => void) => { ipcRenderer.on('arena:status', (_e, v) => cb(!!v)); },
  ready: () => ipcRenderer.send('arena:ready'),
});
