# Mapeamento Anchieta WEB

Aplicativo web de realidade aumentada por localização para o Campus Prof. Pedro C. Fornari, em Jundiaí.

## Abrir

[Abrir aplicativo no GitHub Pages](https://pdrograciano.github.io/Mapeamento-anchieta-WEB/)

Use Safari no iPhone ou Chrome no Android. Toque em **Abrir câmera** e permita câmera, localização exata e orientação. O acesso exige HTTPS. Se o link estiver em um aplicativo de mensagens, abra no navegador do celular.

Escolha um destino com o seletor ou as setas. Com o GPS atualizado, aponte a câmera na direção indicada. O pino mostra o nome do prédio e a distância em linha reta. O aparelho precisa fornecer orientação absoluta ou bússola. Dados de localização, imagem e sensores são processados no navegador.

Se os pinos estiverem desalinhados, use **Ajustar direção**. Escolha um prédio que você reconheça, aponte o centro da câmera para ele e toque em **Alinhar com este prédio**.

**Explorar demonstração** usa uma posição simulada dentro do campus. As teclas 1–6, o seletor e as setas escolhem o ponto. Use o controle de direção ou arraste a área central para olhar ao redor. O modo é identificado na tela.

## Publicação

O aplicativo é estático. No GitHub, configure Settings → Pages → Deploy from a branch → main → / (root). O arquivo .nojekyll permite servir os módulos JavaScript diretamente.

Para desenvolvimento local, execute python -m http.server 8766 na pasta do projeto e abra http://localhost:8766. O navegador permite permissões em localhost. Para acesso pelo celular via rede, use HTTPS.

## Estrutura e testes

- index.html e style.css apresentam a interface.
- app.js controla permissões, câmera, GPS, orientação e desenho 3D.
- geo.js calcula distância por Haversine e azimute.
- assets/map_pin.fbx é o modelo fornecido na atividade.
- assets/pontos.json contém os seis destinos do projeto.
- vendor/three contém os módulos locais de Three.js 0.181.2 e sua licença MIT.

O teste automatizado verificou o carregamento real do FBX, os seis destinos, a seleção, a rotação da demonstração, a sobreposição sobre vídeo simulado, GPS fora do campus e a liberação da câmera ao sair. Câmera, localização e sensores físicos de Android e iPhone devem ser validados no campus. O campo de visão é aproximado e a precisão depende do GPS e da bússola do celular.

Coordenadas derivadas de © colaboradores do [OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL. Prédios 1 a 4, Prédio Administrativo e Anfiteatro. O modelo FBX foi fornecido no enunciado pelo usuário.
