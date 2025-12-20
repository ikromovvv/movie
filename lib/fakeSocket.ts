// // src/lib/fakeSocket.ts
//
// type Listener = (data: any) => void;
//
// class FakeSocket {
//     private events: Record<string, Listener[]> = {};
//
//     on(event: string, callback: Listener) {
//         if (!this.events[event]) this.events[event] = [];
//         this.events[event].push(callback);
//     }
//
//     off(event: string) {
//         this.events[event] = [];
//     }
//
//     emit(event: string, data: any) {
//         if (this.events[event]) {
//             this.events[event].forEach((cb) => cb(data));
//         }
//     }
// }
//
// const fakeSocket = new FakeSocket();
// export default fakeSocket;
