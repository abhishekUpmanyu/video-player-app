import fs from 'fs';

const file = './src/components/ThreeVideoPlayer.tsx';
let data = fs.readFileSync(file, 'utf8');

data = data.replace(
  'const handleUpdate = () => {',
  'const handleUpdate = () => {\n      console.log("handleUpdate bounds", containerRef.current?.clientWidth, containerRef.current?.clientHeight);'
);

data = data.replace(
  'const render = () => {',
  'let logCount = 0;\n    const render = () => {\n      if(logCount++ % 60 === 0) console.log("render bounds", renderer.domElement.width, renderer.domElement.height);'
);

fs.writeFileSync(file, data);
