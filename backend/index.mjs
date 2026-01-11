import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

const app = express();
const PORT = process.env.PORT  8080;
const KIE_API_KEY = process.env.KIE_API_KEY;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN;

if (!KIE_API_KEY) {
  console.error('KIE_API_KEY is not set');
  process.exit(1);
}

app.use(cors({
  origin ALLOWED_ORIGIN  '',
  methods ['POST', 'OPTIONS', 'GET'],
  allowedHeaders ['Content-Type']
}));

app.use(express.json({ limit '5mb' }));

const MODEL_ENDPOINTS = {
  'nano-banana-pro' 'httpsapi.kie.aiapiv1nano-banana-progenerate',
  'seedream' 'httpsapi.kie.aiapiv1seedreamgenerate',
  'flux' 'httpsapi.kie.aiapiv1fluxgenerate',
  'gpt-image-1.5' 'httpsapi.kie.aiapiv1gpt4o-imagegenerate',
  'z-image' 'httpsapi.kie.aiapiv1z-imagegenerate'
};

const MODEL_IMG2IMG_ENDPOINTS = {
  'nano-banana-pro' 'httpsapi.kie.aiapiv1nano-banana-pro-img2imggenerate',
  'seedream' 'httpsapi.kie.aiapiv1seedream-image-to-image',
  'flux' 'httpsapi.kie.aiapiv1flux-kontext-image-to-image',
  'gpt-image-1.5' 'httpsapi.kie.aiapiv1gpt4o-image-to-image',
  'z-image' 'httpsapi.kie.aiapiv1z-image-img2img'
};

 Health check
app.get('health', (req, res) = {
  res.json({ status 'ok' });
});

 Text to Image generation
app.post('apigenerate', async (req, res) = {
  try {
    const { prompt, model, width, height, steps } = req.body  {};

    if (!prompt  !model  !MODEL_ENDPOINTS[model]) {
      return res.status(400).json({ error 'Invalid prompt or model' });
    }

    const url = MODEL_ENDPOINTS[model];
    console.log(`Generating with ${model} ${prompt}`);

    const payload = {
      prompt,
      width width  1024,
      height height  1024,
      steps steps  28,
      n 1
    };

    const response = await fetch(url, {
      method 'POST',
      headers {
        'Authorization' `Bearer ${KIE_API_KEY}`,
        'Content-Type' 'applicationjson'
      },
      body JSON.stringify(payload),
      timeout 60000
    });

    if (!response.ok) {
      const text = await response.text();
      console.error('Kie.ai error', response.status, text);
      return res.status(response.status).json({
        error 'Kie.ai request failed',
        status response.status,
        details text.substring(0, 500)
      });
    }

    const data = await response.json();
    
     Normalize response format
    const images = data.images  data.result.images  [];
    const imageUrls = images.map(img =
      typeof img === 'string'  img  (img.url  img.image_url)
    ).filter(Boolean);

    return res.json({
      success true,
      images imageUrls,
      model,
      prompt
    });
  } catch (e) {
    console.error('Error in apigenerate', e);
    return res.status(500).json({ error 'Internal server error', message e.message });
  }
});

 Image to Image generation
app.post('apiimage-to-image', async (req, res) = {
  try {
    const { prompt, model, imageUrl, width, height, steps } = req.body  {};

    if (!prompt  !imageUrl  !model  !MODEL_IMG2IMG_ENDPOINTS[model]) {
      return res.status(400).json({
        error 'prompt, imageUrl, and valid model are required'
      });
    }

    const url = MODEL_IMG2IMG_ENDPOINTS[model];
    console.log(`Image to Image with ${model} ${prompt}`);

    const payload = {
      prompt,
      image_urls [imageUrl],
      width width  1024,
      height height  1024,
      steps steps  20,
      n 1
    };

    const response = await fetch(url, {
      method 'POST',
      headers {
        'Authorization' `Bearer ${KIE_API_KEY}`,
        'Content-Type' 'applicationjson'
      },
      body JSON.stringify(payload),
      timeout 60000
    });

    if (!response.ok) {
      const text = await response.text();
      console.error('Kie.ai img2img error', response.status, text);
      return res.status(response.status).json({
        error 'Kie.ai img2img failed',
        status response.status,
        details text.substring(0, 500)
      });
    }

    const data = await response.json();
    
     Normalize response format
    const images = data.images  data.result.images  [];
    const imageUrls = images.map(img =
      typeof img === 'string'  img  (img.url  img.image_url)
    ).filter(Boolean);

    return res.json({
      success true,
      images imageUrls,
      model,
      prompt
    });
  } catch (e) {
    console.error('Error in apiimage-to-image', e);
    return res.status(500).json({ error 'Internal server error', message e.message });
  }
});

app.listen(PORT, () = {
  console.log(`Server listening on port ${PORT}`);
  console.log(`CORS enabled for ${ALLOWED_ORIGIN  'all origins'}`);
});
