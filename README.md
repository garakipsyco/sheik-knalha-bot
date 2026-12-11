# SHEIK KNALHA BOT

<div align="center">

  <img src="https://ibb.co/dwP6N3RH" width="100%" alt="Sheik Knalha Bot">

  <h2>Desenvolvido por Garaki</h2>

  <a href="https://wa.me/553287103239">
    <img src="https://img.shields.io/badge/WhatsApp-Entrar%20em%20contato-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="WhatsApp">
  </a>

  <a href="https://streamable.com/tbeg7e">
    <img src="https://img.shields.io/badge/Assistir-Apresentação%20do%20Desenvolvedor-red?style=for-the-badge&logo=streamable&logoColor=white" alt="Apresentação">
  </a>

  <br><br>

  ![Node.js](https://img.shields.io/badge/Node.js-24.x-339933?style=for-the-badge&logo=node.js&logoColor=white)
  ![Termux](https://img.shields.io/badge/Termux-Android-black?style=for-the-badge&logo=android)
  ![WhatsApp](https://img.shields.io/badge/WhatsApp-Bot-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)

</div>

---

## SOBRE O PROJETO

O **SHEIK KNALHA BOT** é um projeto de automação para WhatsApp desenvolvido em Node.js, com suporte à instalação automatizada no Android através do Termux.

## INSTALAÇÃO AUTOMÁTICA

Abra o Termux e execute o comando abaixo:

```bash
pkg update -y && pkg install -y git && git clone https://github.com/garakipsyco/sheik-knalha-bot.git && cd sheik-knalha-bot && chmod +x install.sh start.sh && bash install.sh && bash start.sh
```

O instalador prepara automaticamente:

- Dependências do Node.js.
- Ferramentas necessárias do Termux.
- SQLite e Sharp.
- FFmpeg e yt-dlp.
- Diretórios necessários para o funcionamento.

## CONECTAR AO WHATSAPP

1. Aguarde o bot iniciar.
2. Localize o QR Code exibido no terminal.
3. Abra o WhatsApp no celular.
4. Acesse **Dispositivos conectados**.
5. Selecione **Conectar dispositivo**.
6. Escaneie o QR Code.

## INICIAR NOVAMENTE

Depois da instalação, utilize:

```bash
cd ~/sheik-knalha-bot && bash start.sh
```

## ATUALIZAR O PROJETO

Para baixar as atualizações disponíveis no GitHub:

```bash
cd ~/sheik-knalha-bot && git pull origin main
```

Se houver alterações nas dependências, execute:

```bash
bash install.sh
```

Depois, inicie novamente:

```bash
bash start.sh
```

## ESTRUTURA DE DADOS

O projeto utiliza os seguintes diretórios e arquivos:

| Diretório | Finalidade |
|---|---|
| `database/BOT-QR/` | Arquivos relacionados à conexão |
| `database/users/` | Dados dos usuários |
| `database/` | Banco de dados e configurações |

**Importante:** preserve esses diretórios durante atualizações para evitar perda de dados locais e da sessão do WhatsApp.

## CONTATO E APRESENTAÇÃO

**Desenvolvedor:** Garaki

**WhatsApp:** [+55 32 8710-3239](https://wa.me/553287103239)

**Apresentação do desenvolvedor:** [Assistir no Streamable](https://streamable.com/tbeg7e)

## REPOSITÓRIO OFICIAL

[GitHub — SHEIK KNALHA BOT](https://github.com/garakipsyco/sheik-knalha-bot)

---

<div align="center">

**SHEIK KNALHA BOT**

*Desenvolvimento, tecnologia e automação.*

</div>
