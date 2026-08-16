import { createServer } from 'node:http';
import { createApp } from './app';
import { attachRelay } from './relay';

const port = Number(process.env.PORT ?? 3001);

const server = createServer(createApp());
attachRelay(server);

server.listen(port, () => {
  console.log(`santorini server listening on :${port} (http + ws)`);
});
