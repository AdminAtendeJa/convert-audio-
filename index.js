const express = require('express');
const axios = require('axios');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const execAsync = promisify(exec);

const app = express();
app.use(express.json());

const TMP_DIR = '/tmp/audio-conversions';
if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });

app.post('/convertir-audio', async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: 'Falta el campo url' });

  const id = Date.now() + '_' + Math.random().toString(36).slice(2);
  const inputPath = path.join(TMP_DIR, `input_${id}.mp3`);
  const outputPath = path.join(TMP_DIR, `output_${id}.ogg`);

  try {
    // 1. Descargar el mp3
    const response = await axios.get(url, { responseType: 'arraybuffer' });
    fs.writeFileSync(inputPath, response.data);

    // 2. Convertir con ffmpeg
    await execAsync(
      `ffmpeg -y -i "${inputPath}" -c:a libopus -b:a 64k -ar 16000 -ac 1 "${outputPath}"`
    );

    // 3. Leer resultado y devolver en base64
    const audioBuffer = fs.readFileSync(outputPath);
    const audioBase64 = audioBuffer.toString('base64');

    res.json({
      audioBase64,
      mimetype: 'audio/ogg; codecs=opus'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  } finally {
    // Limpieza
    if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
  }
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Audio converter corriendo en puerto ${PORT}`));