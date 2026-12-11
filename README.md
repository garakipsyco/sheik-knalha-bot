# SHEIK KNALHA BOT

Bot para WhatsApp desenvolvido em Node.js, com instalação automatizada para Android usando Termux.

## Requisitos

- Android com Termux instalado.
- Conexão com a internet.
- Arquitetura ARM64 (aarch64).
- Conta do WhatsApp para conectar ao bot.

## 1. Instalação automática

Abra o Termux e execute o comando completo:

```bash
pkg update -y && pkg install -y git && git clone https://github.com/garakipsyco/sheik-knalha-bot.git && cd sheik-knalha-bot && chmod +x install.sh start.sh && bash install.sh && bash start.sh
```

O instalador realizará automaticamente:

- Atualização dos pacotes do Termux.
- Instalação das dependências necessárias.
- Preparação do ambiente Node.js.
- Configuração das dependências nativas.
- Verificação do SQLite e Sharp.
- Verificação do FFmpeg e yt-dlp.
- Preparação dos diretórios do bot.

## 2. Conectar ao WhatsApp

1. Aguarde o bot iniciar.
2. Localize o QR Code exibido no terminal.
3. Abra o WhatsApp no celular.
4. Acesse **Dispositivos conectados**.
5. Selecione **Conectar dispositivo**.
6. Escaneie o QR Code apresentado pelo Termux.

A conexão depende da autenticação pelo WhatsApp.

## 3. Iniciar novamente

Depois da instalação, para iniciar o bot:

```bash
cd ~/sheik-knalha-bot && bash start.sh
```

## 4. Atualizar o bot

Para baixar as atualizações do GitHub:

```bash
cd ~/sheik-knalha-bot && git pull origin main
```

Se houver alterações nas dependências, execute novamente:

```bash
bash install.sh
```

Depois, inicie:

```bash
bash start.sh
```

## 5. Estrutura de dados

O projeto utiliza diretórios locais para armazenar informações necessárias ao funcionamento:

- `database/BOT-QR/` — arquivos relacionados à conexão.
- `database/users/` — dados dos usuários.
- `database/` — banco de dados e configurações.

**Importante:** não apague esses diretórios durante atualizações se quiser preservar os dados locais e a sessão do WhatsApp.

## 6. Solução de problemas

Se o bot apresentar problemas de dependências:

```bash
cd ~/sheik-knalha-bot
bash install.sh
```

Se precisar reiniciar:

```bash
bash start.sh
```

Se o QR Code expirar, siga o procedimento de autenticação novamente.

## Repositório oficial

GitHub: https://github.com/garakipsyco/sheik-knalha-bot

---

**SHEIK KNALHA BOT**  
Instalação automatizada para Termux.
