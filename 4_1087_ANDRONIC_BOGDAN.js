class ImageEditor {
  constructor() {
    this.canvas = document.getElementById("imageCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.histogramCanvas = document.getElementById("histogram");
    this.histCtx = this.histogramCanvas.getContext("2d");
    this.dropZone = document.getElementById("dropZone");
    this.imageLoaded = false;

    this.selection = {
      startX: 0,
      startY: 0,
      width: 0,
      height: 0,
      isSelecting: false,
      isMoving: false,
      moveOffsetX: 0,
      moveOffsetY: 0,
    };

    this.setupEventListeners();
  }

  setupEventListeners() {
    const fileInput = document.getElementById("fileInput");
    this.dropZone.addEventListener("dragover", (e) => {
      if (!this.imageLoaded) {
        e.preventDefault();
        this.dropZone.classList.add("dragover");
      }
    });

    this.dropZone.addEventListener("dragleave", () => {
      if (!this.imageLoaded) {
        this.dropZone.classList.remove("dragover");
      }
    });

    this.dropZone.addEventListener("drop", (e) => {
      if (!this.imageLoaded) {
        e.preventDefault();
        this.dropZone.classList.remove("dragover");
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith("image/")) {
          this.loadImage(file);
        }
      }
    });

    this.dropZone.addEventListener("click", (e) => {
      if (!this.imageLoaded) {
        fileInput.click();
      }
    });

    fileInput.addEventListener("change", (e) => {
      if (!this.imageLoaded && e.target.files[0]) {
        this.loadImage(e.target.files[0]);
      }
    });

    this.canvas.addEventListener("mousedown", this.handleMouseDown.bind(this));
    this.canvas.addEventListener("mousemove", this.handleMouseMove.bind(this));
    this.canvas.addEventListener("mouseup", this.handleMouseUp.bind(this));

    document
      .getElementById("scaleBtn")
      .addEventListener("click", () => this.scaleImage());
    document
      .getElementById("addTextBtn")
      .addEventListener("click", () => this.addText());
    document
      .getElementById("cropBtn")
      .addEventListener("click", () => this.cropImage());
    document
      .getElementById("clearSelectionBtn")
      .addEventListener("click", () => this.clearSelection());
    document
      .getElementById("saveBtn")
      .addEventListener("click", () => this.saveImage());
    document
      .getElementById("grayscaleBtn")
      .addEventListener("click", () => this.applyEffect("grayscale"));
    document
      .getElementById("sepiaBtn")
      .addEventListener("click", () => this.applyEffect("sepia"));
    document
      .getElementById("invertBtn")
      .addEventListener("click", () => this.applyEffect("invert"));
  }

  loadImage(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        this.canvas.width = img.width;
        this.canvas.height = img.height;
        this.ctx.drawImage(img, 0, 0);
        this.originalImage = img;
        this.imageLoaded = true;
        document.getElementById("uploadPrompt").classList.add("hidden");
        this.canvas.classList.add("visible");
        this.dropZone.classList.add("image-loaded");
        this.updateHistogram();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  handleMouseDown(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (e.shiftKey && this.isPointInSelection(x, y)) {
      this.selection.isMoving = true;
      this.selection.moveOffsetX = x - this.selection.startX;
      this.selection.moveOffsetY = y - this.selection.startY;
    } else {
      this.selection.isSelecting = true;
      this.selection.startX = x;
      this.selection.startY = y;
      this.selection.width = 0;
      this.selection.height = 0;
    }
  }

  handleMouseMove(e) {
    if (!this.selection.isSelecting && !this.selection.isMoving) return;

    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (this.selection.isSelecting) {
      this.selection.width = x - this.selection.startX;
      this.selection.height = y - this.selection.startY;
    } else if (this.selection.isMoving) {
      this.selection.startX = x - this.selection.moveOffsetX;
      this.selection.startY = y - this.selection.moveOffsetY;
    }

    this.drawImage();
    this.updateHistogram();
  }

  handleMouseUp() {
    this.selection.isSelecting = false;
    this.selection.isMoving = false;
  }

  isPointInSelection(x, y) {
    return (
      x >= this.selection.startX &&
      x <= this.selection.startX + this.selection.width &&
      y >= this.selection.startY &&
      y <= this.selection.startY + this.selection.height
    );
  }

  drawImage() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.originalImage, 0, 0);

    if (this.selection.width && this.selection.height) {
      this.ctx.strokeStyle = "#00f";
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(
        this.selection.startX,
        this.selection.startY,
        this.selection.width,
        this.selection.height
      );
    }
  }

  updateHistogram() {
    const imageData = this.ctx.getImageData(
      this.selection.startX,
      this.selection.startY,
      this.selection.width || this.canvas.width,
      this.selection.height || this.canvas.height
    );

    const histData = {
      r: new Array(256).fill(0),
      g: new Array(256).fill(0),
      b: new Array(256).fill(0),
    };

    for (let i = 0; i < imageData.data.length; i += 4) {
      histData.r[imageData.data[i]]++;
      histData.g[imageData.data[i + 1]]++;
      histData.b[imageData.data[i + 2]]++;
    }

    this.drawHistogram(histData);
  }

  drawHistogram(histData) {
    const hist = this.histogramCanvas;
    const ctx = this.histCtx;
    ctx.clearRect(0, 0, hist.width, hist.height);

    const max = Math.max(...histData.r, ...histData.g, ...histData.b);

    const drawChannel = (data, color) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;

      for (let i = 0; i < 256; i++) {
        const x = (i / 256) * hist.width;
        const y = hist.height - (data[i] / max) * hist.height;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    drawChannel(histData.r, "red");
    drawChannel(histData.g, "green");
    drawChannel(histData.b, "blue");
  }

  scaleImage() {
    const width = parseInt(document.getElementById("widthInput").value);
    const height = parseInt(document.getElementById("heightInput").value);

    if (width || height) {
      const ratio = this.originalImage.width / this.originalImage.height;
      const newWidth = width || height * ratio;
      const newHeight = height || width / ratio;

      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = newWidth;
      tempCanvas.height = newHeight;
      const tempCtx = tempCanvas.getContext("2d");
      tempCtx.drawImage(this.originalImage, 0, 0, newWidth, newHeight);

      this.canvas.width = newWidth;
      this.canvas.height = newHeight;
      this.ctx.drawImage(tempCanvas, 0, 0);

      const newImage = new Image();
      newImage.src = tempCanvas.toDataURL();
      this.originalImage = newImage;
    }
  }

  cropImage() {
    if (!this.selection.width || !this.selection.height) return;

    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = Math.abs(this.selection.width);
    tempCanvas.height = Math.abs(this.selection.height);

    const tempCtx = tempCanvas.getContext("2d");

    const startX =
      this.selection.width < 0
        ? this.selection.startX + this.selection.width
        : this.selection.startX;
    const startY =
      this.selection.height < 0
        ? this.selection.startY + this.selection.height
        : this.selection.startY;

    tempCtx.drawImage(
      this.canvas,
      startX,
      startY,
      Math.abs(this.selection.width),
      Math.abs(this.selection.height),
      0,
      0,
      Math.abs(this.selection.width),
      Math.abs(this.selection.height)
    );

    this.canvas.width = Math.abs(this.selection.width);
    this.canvas.height = Math.abs(this.selection.height);
    this.ctx.drawImage(tempCanvas, 0, 0);

    const newImage = new Image();
    newImage.src = this.canvas.toDataURL();
    this.originalImage = newImage;

    this.selection = {
      startX: 0,
      startY: 0,
      width: 0,
      height: 0,
      isSelecting: false,
      isMoving: false,
    };
  }

  clearSelection() {
    if (!this.selection.width || !this.selection.height) return;

    this.ctx.fillStyle = "white";
    this.ctx.fillRect(
      this.selection.startX,
      this.selection.startY,
      this.selection.width,
      this.selection.height
    );

    const newImage = new Image();
    newImage.src = this.canvas.toDataURL();
    this.originalImage = newImage;

    this.selection = {
      startX: 0,
      startY: 0,
      width: 0,
      height: 0,
      isSelecting: false,
      isMoving: false,
    };

    this.updateHistogram();
  }

  addText() {
    const text = document.getElementById("textInput").value;
    const fontSize = document.getElementById("fontSizeInput").value;
    const color = document.getElementById("textColorInput").value;

    if (text && fontSize) {
      this.ctx.font = `${fontSize}px Arial`;
      this.ctx.fillStyle = color;
      this.ctx.fillText(text, this.selection.startX, this.selection.startY);

      const newImage = new Image();
      newImage.src = this.canvas.toDataURL();
      this.originalImage = newImage;
    }
  }

  applyEffect(effect) {
    const imageData = this.ctx.getImageData(
      this.selection.startX,
      this.selection.startY,
      this.selection.width || this.canvas.width,
      this.selection.height || this.canvas.height
    );

    for (let i = 0; i < imageData.data.length; i += 4) {
      const r = imageData.data[i];
      const g = imageData.data[i + 1];
      const b = imageData.data[i + 2];

      switch (effect) {
        case "grayscale":
          const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          imageData.data[i] = gray;
          imageData.data[i + 1] = gray;
          imageData.data[i + 2] = gray;
          break;

        case "sepia":
          imageData.data[i] = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
          imageData.data[i + 1] = Math.min(
            255,
            r * 0.349 + g * 0.686 + b * 0.168
          );
          imageData.data[i + 2] = Math.min(
            255,
            r * 0.272 + g * 0.534 + b * 0.131
          );
          break;

        case "invert":
          imageData.data[i] = 255 - r;
          imageData.data[i + 1] = 255 - g;
          imageData.data[i + 2] = 255 - b;
          break;
      }
    }

    this.ctx.putImageData(
      imageData,
      this.selection.startX || 0,
      this.selection.startY || 0
    );

    const newImage = new Image();
    newImage.src = this.canvas.toDataURL();
    this.originalImage = newImage;
  }

  saveImage() {
    const link = document.createElement("a");
    link.download = "edited-image.png";
    link.href = this.canvas.toDataURL();
    link.click();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  window.imageEditor = new ImageEditor();
});
