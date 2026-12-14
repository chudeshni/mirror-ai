export default {
  async fetch(request, env, ctx) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    // 1. Удаление фона
    if (request.method === "POST" && url.pathname === "/remove-bg") {
      try {
        const { imageBase64 } = await request.json();
        if (!imageBase64) {
          return new Response(JSON.stringify({ error: "No image" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
        const binaryString = atob(base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: "image/jpeg" });

        const formData = new FormData();
        formData.append("image", blob, "image.jpg");

        const response = await fetch("https://api.nobg.akshit.io/api/v1/remove-background", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) throw new Error(`API error: ${response.status}`);

        const resultBlob = await response.blob();
        const arrayBuffer = await resultBlob.arrayBuffer();
        let bin = '';
        const u8 = new Uint8Array(arrayBuffer);
        for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
        const base64Result = btoa(bin);

        return new Response(JSON.stringify({ image: `data:image/png;base64,${base64Result}` }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // 2. Анализ фото через Hugging Face
    if (request.method === "POST" && url.pathname === "/analyze") {
      try {
        const { imageBase64 } = await request.json();
        if (!imageBase64) {
          return new Response(JSON.stringify({ error: "No image" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
        const binaryString = atob(base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }

        const response = await fetch(
          "https://api-inference.huggingface.co/models/google/vit-base-patch16-224",
          {
            headers: {
              Authorization: `Bearer ${env.HF_TOKEN}`,
              "Content-Type": "application/json",
            },
            method: "POST",
            body: bytes,
          }
        );

        const result = await response.json();
        return new Response(JSON.stringify({ predictions: result }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // 3. Поиск магазина
    if (request.method === "POST" && url.pathname === "/find-shop") {
      try {
        const { itemType, color } = await request.json();
        const shops = [
          { name: 'Wildberries', url: `https://www.wildberries.ru/catalog/0/search.aspx?search=${itemType}%20${color}` },
          { name: 'Lamoda', url: `https://www.lamoda.ru/catalogsearch/result/?q=${itemType}%20${color}` },
          { name: 'Ozon', url: `https://www.ozon.ru/search/?text=${itemType}%20${color}` },
          { name: 'ASOS', url: `https://www.asos.com/search/?q=${itemType}%20${color}` }
        ];
        return new Response(JSON.stringify({ shops }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    return new Response("MIRROR AI Backend is running!", { headers: corsHeaders });
  },
};