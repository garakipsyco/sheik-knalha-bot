# SHEIK KNALHA BOT

\<div align="center">   \<img src="[https://i.ibb.co/Kp27tQJ8/banner.jpg](https://i.ibb.co/Kp27tQJ8/banner.jpg)" width="100%" alt="Sheik Knalha Bot">

&#x20; \<h2>Desenvolvido por Garaki\</h2>

&#x20; \<a href="[https://wa.me/553287103239](https://wa.me/553287103239)">     \<img src="[https://img.shields.io/badge/WhatsApp-Entrar%20em%20contato-25D366?style=for-the-badge&logo=whatsapp&logoColor=white](https://img.shields.io/badge/WhatsApp-Entrar%20em%20contato-25D366?style=for-the-badge\&logo=whatsapp\&logoColor=white)" alt="WhatsApp">   \</a>

&#x20; \<a href="[https://streamable.com/tbeg7e](https://streamable.com/tbeg7e)">
&#x20;   \<img src="[https://img.shields.io/badge/Assistir-Apresentação%20do%20Desenvolvedor-red?style=for-the-badge&logo=streamable&logoColor=white](https://img.shields.io/badge/Assistir-Apresentação%20do%20Desenvolvedor-red?style=for-the-badge\&logo=streamable\&logoColor=white)" alt="Apresentação">
&#x20; \</a>

\<br>\<br>


\


\</div>

---

## Sobre o projeto

O SHEIK KNALHA BOT é um projeto de automação para WhatsApp desenvolvido em Node.js, com suporte à instalação automatizada no Android através do Termux.

## Instalação automática

Abra o Termux e execute:

```bash
pkg update -y && pkg install -y git && git clone https://github.com/garakipsyco/sheik-knalha-bot.git && cd sheik-knalha-bot && chmod +x install.sh start.sh && bash install.sh && bash start.sh
```

O instalador prepara automaticamente:

- Dependências do Node.js.
- Ferramentas necessárias do Termux.
- SQLite e Sharp.
- FFmpeg e yt-dlp.
- Diretórios necessários para o funcionamento.

## Conectar ao WhatsApp

1. Aguarde o bot iniciar.
2. Localize o QR Code no terminal.
3. Abra o WhatsApp no celular.
4. Entre em **Dispositivos conectados**.
5. Selecione **Conectar dispositivo**.
6. Escaneie o QR Code.

## Iniciar novamente

Depois da instalação:

```bash
cd ~/sheik-knalha-bot && bash start.sh
```

## Atualizar o projeto

```bash
cd ~/sheik-knalha-bot && git pull origin main
```

Se houver alterações nas dependências:

```bash
bash install.sh
```

## Estrutura de dados

O projeto utiliza:

- `database/BOT-QR/` — arquivos relacionados à conexão.
- `database/users/` — dados dos usuários.
- `database/` — banco de dados e configurações.

**Importante:** preserve esses diretórios durante atualizações para evitar perda de dados locais e da sessão.

## Contato e apresentação

**Desenvolvedor:** Garaki

**WhatsApp:** +55 32 8710-3239

**Apresentação:** [https://streamable.com/tbeg7e](https://streamable.com/tbeg7e)

## Repositório oficial

[GitHub — SHEIK KNALHA BOT](https://github.com/garakipsyco/sheik-knalha-bot)

---

\<div align="center">

**SHEIK KNALHA BOT**

*Desenvolvimento, tecnologia e automação.*

\</div>
