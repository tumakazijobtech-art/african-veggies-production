// Lets visitors play audio files from their own device. Nothing is uploaded.
export default function pickMusic(onPicked) {
  document.getElementById('own-music-input')?.remove();
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'audio/*';
  input.multiple = true;
  input.hidden = true;
  input.id = 'own-music-input';
  input.onchange = () => {
    const files = [...input.files];
    input.remove();
    if (!files.length) return;
    window.dispatchEvent(new CustomEvent('av-own-music', { detail: files }));
    onPicked?.();
  };
  document.body.append(input);
  input.click();
}