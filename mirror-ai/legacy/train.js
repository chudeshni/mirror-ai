// --- ОБУЧЕНИЕ ИИ (TRANSFER LEARNING) ---
let trainData = {
  top: [],
  bottom: [],
  shoes: []
};

// Загрузка фото в массивы
document.getElementById('train-top').addEventListener('change', (e) => {
  trainData.top = Array.from(e.target.files);
  document.getElementById('count-top').textContent = `Загружено: ${trainData.top.length}`;
});

document.getElementById('train-bottom').addEventListener('change', (e) => {
  trainData.bottom = Array.from(e.target.files);
  document.getElementById('count-bottom').textContent = `Загружено: ${trainData.bottom.length}`;
});

document.getElementById('train-shoes').addEventListener('change', (e) => {
  trainData.shoes = Array.from(e.target.files);
  document.getElementById('count-shoes').textContent = `Загружено: ${trainData.shoes.length}`;
});

// --- ЗАПУСК ОБУЧЕНИЯ ---
async function startTraining() {
  const status = document.getElementById('train-status');
  
  if (trainData.top.length < 5 || trainData.bottom.length < 5 || trainData.shoes.length < 5) {
    status.textContent = '⚠️ Загрузи хотя бы по 5 фото в каждую категорию!';
    return;
  }

  status.textContent = '🧠 Загружаем модель...';

  try {
    const mobilenet = await window.mobilenet.load();
    status.textContent = '📸 Обрабатываем фото...';

    const images = [];
    const labels = [];

    const loadImage = (file) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 224;
          canvas.height = 224;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, 224, 224);
          const tensor = tf.browser.fromPixels(canvas).toFloat().div(255);
          resolve(tensor);
        };
        img.src = URL.createObjectURL(file);
      });
    };

    for (let file of trainData.top) {
      images.push(await loadImage(file));
      labels.push(0);
    }
    for (let file of trainData.bottom) {
      images.push(await loadImage(file));
      labels.push(1);
    }
    for (let file of trainData.shoes) {
      images.push(await loadImage(file));
      labels.push(2);
    }

    status.textContent = '⚙️ Тренируем модель (это займёт 10–20 секунд)...';

    const xs = tf.stack(images);
    const ys = tf.oneHot(tf.tensor1d(labels, 'int32'), 3);

    const model = tf.sequential();
    model.add(tf.layers.flatten({ inputShape: [224, 224, 3] }));
    model.add(tf.layers.dense({ units: 128, activation: 'relu' }));
    model.add(tf.layers.dense({ units: 3, activation: 'softmax' }));

    model.compile({
      optimizer: tf.train.adam(0.001),
      loss: 'categoricalCrossentropy',
      metrics: ['accuracy']
    });

    await model.fit(xs, ys, {
      epochs: 10,
      batchSize: 8,
      callbacks: {
        onEpochEnd: (epoch, logs) => {
          status.textContent = `⚙️ Эпоха ${epoch + 1}/10, Точность: ${(logs.acc * 100).toFixed(1)}%`;
        }
      }
    });

    await model.save('indexeddb://mirror-ai-model');
    
    status.textContent = '✅ Модель обучена и сохранена! Теперь ИИ будет умнее.';
    
    trainData = { top: [], bottom: [], shoes: [] };
    document.getElementById('train-top').value = '';
    document.getElementById('train-bottom').value = '';
    document.getElementById('train-shoes').value = '';
    document.getElementById('count-top').textContent = 'Загружено: 0';
    document.getElementById('count-bottom').textContent = 'Загружено: 0';
    document.getElementById('count-shoes').textContent = 'Загружено: 0';

  } catch (e) {
    console.error(e);
    status.textContent = '❌ Ошибка обучения. Проверь консоль (F12).';
  }
}