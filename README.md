# Afinador de Bateria

Web app (PWA) em TypeScript + React + Vite. Roda no iPhone (Safari) e no Android (Chrome) e pode ser adicionado à tela inicial.

## Abas

- **Afinar**: escolha a peça e a pele (ataque ou resposta) e bata no centro. O app mostra a nota medida, o alvo, quanto falta (cents ou semitons) e se você deve apertar ou afrouxar. Dá para salvar a medida como "minha afinação" daquela pele.
- **Equalizar**: bata de leve perto de cada parafuso, seguindo a numeração. Cada ponto fica verde (ok), vermelho (aperte) ou azul (afrouxe) em relação à mediana dos outros.
- **Kit**: kits prontos, tamanho de cada peça, estilo (Rock, Metal, Hard rock, Pop, Funk, Reggae, Jazz, Blues, Samba/MPB, Gospel) ou afinação padrão (Bem grave, Grave, Médio, Agudo, Bem agudo), tolerância e sensibilidade.

## Rodar no celular (rede local)

```bash
npm install
npm run dev
```

1. O terminal mostra um endereço `Network: https://192.168.x.x:5173`. Abra esse endereço no celular, que precisa estar no mesmo Wi-Fi.
2. Aceite o aviso de certificado. Ele aparece porque o certificado é local, e o HTTPS é obrigatório para liberar o microfone.
3. Toque em **Começar a ouvir** e permita o microfone.

## Deixar instalado de vez

1. Rode `npm run build` (gera a pasta `dist/`).
2. Publique `dist/` em qualquer hospedagem estática com HTTPS (Cloudflare Pages, Netlify, Vercel, S3+CloudFront).
3. Abra no celular. No iPhone: Compartilhar → **Adicionar à Tela de Início**. No Android: menu → **Instalar app**.

## Virar app de loja (opcional)

O mesmo código vira app nativo com Capacitor:

```bash
npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npx cap init Afinador com.samuelfalci.afinador --web-dir dist
npm run build && npx cap add ios && npx cap add android && npx cap sync
```

No iOS, adicione `NSMicrophoneUsageDescription` ao `Info.plist`. No Android, adicione a permissão `RECORD_AUDIO`.

## Como a detecção funciona (`src/dsp`)

1. `hitDetector.ts`: detecta a batida pelo salto de energia e captura cerca de 0,9 s depois dela.
2. `analyzer.ts`: pula os primeiros 40 ms (ataque ruidoso e nota "descendo") e calcula uma FFT de 131 072 pontos sobre a parte que decai, com interpolação parabólica dos picos.
3. Escolhe o pico mais grave relevante dentro da faixa esperada para a peça.
4. Se a janela inicial mostrar um modo fundamental (0,1) que já morreu, cerca de 1,5–1,75× abaixo, usa esse modo.
5. No modo Equalizar, usa o pico dominante, preferindo o mais próximo da mediana dos pontos já medidos.

`npm test` roda os testes com tambores sintéticos: duas peles, subida de nota, ruído e microfone que corta graves.

## Limitações conhecidas

- As faixas de frequência por tamanho (`src/model/drums.ts`) e os presets de estilo (`src/model/presets.ts`) são pontos de partida aproximados. Ajuste ao seu gosto.
- O Safari do iOS nem sempre respeita o pedido de desligar o ganho automático. Se a leitura do bumbo ficar instável, aproxime o celular da pele.
- O microfone do celular capta mal abaixo de ~50 Hz. Para bumbos muito graves, aproxime o celular da pele de resposta.
