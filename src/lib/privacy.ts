import type { Locale } from './profile';

type PrivacyContent = {
  title: string;
  description: string;
  updated: string;
  intro: string;
  sections: { title: string; body: string }[];
  notice: string;
};

export const privacyContent: Record<Locale, PrivacyContent> = {
  en: {
    title: 'Privacy policy',
    description: 'How this portfolio collects, uses, stores and protects personal data.',
    updated: 'Last updated: December 26, 2026',
    intro:
      'This policy explains how Thiago Pivatto, the controller of the personal data processed by this website, handles that data under the Brazilian General Data Protection Law (LGPD, Law No. 13,709/2018).',
    sections: [
      {
        title: 'Data collected',
        body: 'When you use the contact form, you provide your name, email address and message, and optionally your company. The form also sends the language of the page. Please do not include sensitive personal data or confidential information in your message.',
      },
      {
        title: 'Purpose and legal basis',
        body: 'Contact data is used to respond to your message and, when relevant, to discuss professional opportunities or prepare a contract. Processing is based on preliminary procedures related to a contract at your request (LGPD, Art. 7, V) or on the legitimate interest in responding to professional inquiries (Art. 7, IX). Your data is not sold or used for advertising.',
      },
      {
        title: 'Service providers',
        body: 'The website is hosted by Vercel, which also provides aggregated audience and performance statistics through Vercel Web Analytics and Speed Insights. Contact messages are delivered by Resend. Cloudflare Turnstile may be used to prevent spam, and Upstash may process technical identifiers to limit repeated requests. Technical error logs are used to diagnose failures. These providers may process data outside Brazil under their own safeguards.',
      },
      {
        title: 'Browser storage',
        body: 'Your browser stores your theme preference in local storage. The contact form saves an unsent draft in session storage so that it is not lost if the page reloads; the draft is removed after a successful submission or when the browser session ends. A language preference cookie may also be set. This website does not use advertising cookies. You can clear this data in your browser settings.',
      },
      {
        title: 'Retention',
        body: 'The website does not keep a database of contact messages. Messages received by email are retained only for as long as needed to respond, maintain the resulting professional relationship, or meet legal obligations. Technical security and rate-limiting data is temporary. You may request deletion of your messages at any time, subject to legal retention requirements.',
      },
      {
        title: 'External links',
        body: 'Scheduling a call opens Calendly in a new tab. If you arrived through a campaign link, campaign parameters may be forwarded to Calendly. Calendly, LinkedIn and GitHub have their own privacy policies, which apply when you visit those services.',
      },
      {
        title: 'Your rights',
        body: 'Under Article 18 of the LGPD, you may request confirmation that your data is processed, access, correction, anonymization, blocking, deletion, portability, and information about sharing. You may also object to processing and file a complaint with the Brazilian National Data Protection Authority (ANPD). To exercise these rights, contact me by email.',
      },
      {
        title: 'Changes to this policy',
        body: 'This policy may be updated when the website changes. The date at the top of this page indicates the latest revision.',
      },
    ],
    notice: 'By sending this form, you acknowledge that your data will be used to respond to your message, as described in the',
  },
  'pt-br': {
    title: 'Política de privacidade',
    description: 'Como este portfólio coleta, utiliza, armazena e protege dados pessoais.',
    updated: 'Última atualização: 26 de dezembro de 2026',
    intro:
      'Esta política explica como Thiago Pivatto, controlador dos dados pessoais tratados neste site, lida com esses dados de acordo com a Lei Geral de Proteção de Dados Pessoais (LGPD, Lei nº 13.709/2018).',
    sections: [
      {
        title: 'Dados coletados',
        body: 'Ao usar o formulário de contato, você informa seu nome, endereço de e-mail e mensagem e, opcionalmente, sua empresa. O formulário também envia o idioma da página. Evite incluir dados pessoais sensíveis ou informações confidenciais na mensagem.',
      },
      {
        title: 'Finalidade e base legal',
        body: 'Os dados de contato são usados para responder à sua mensagem e, quando aplicável, conversar sobre oportunidades profissionais ou preparar um contrato. O tratamento se baseia em procedimentos preliminares relacionados a um contrato, a pedido do titular (LGPD, art. 7º, V), ou no legítimo interesse de responder a contatos profissionais (art. 7º, IX). Seus dados não são vendidos nem usados para publicidade.',
      },
      {
        title: 'Prestadores de serviços',
        body: 'O site é hospedado pela Vercel, que também fornece estatísticas agregadas de audiência e desempenho por meio do Vercel Web Analytics e do Speed Insights. As mensagens de contato são entregues pelo Resend. O Cloudflare Turnstile pode ser usado para evitar spam, e o Upstash pode processar identificadores técnicos para limitar requisições repetidas. Registros técnicos de erros são usados para diagnosticar falhas. Esses prestadores podem tratar dados fora do Brasil, conforme suas próprias salvaguardas.',
      },
      {
        title: 'Armazenamento no navegador',
        body: 'Seu navegador guarda a preferência de tema no armazenamento local. O formulário de contato salva o rascunho não enviado no armazenamento da sessão, para que ele não seja perdido se a página for recarregada; o rascunho é removido após o envio bem-sucedido ou ao encerrar a sessão do navegador. Um cookie de preferência de idioma também pode ser definido. Este site não utiliza cookies de publicidade. Você pode apagar esses dados nas configurações do navegador.',
      },
      {
        title: 'Retenção',
        body: 'O site não mantém um banco de dados com as mensagens de contato. As mensagens recebidas por e-mail são mantidas apenas pelo tempo necessário para responder, manter a relação profissional resultante ou cumprir obrigações legais. Os dados técnicos de segurança e de limitação de requisições são temporários. Você pode solicitar a exclusão das suas mensagens a qualquer momento, ressalvadas as obrigações legais de conservação.',
      },
      {
        title: 'Links externos',
        body: 'O agendamento de uma conversa abre o Calendly em uma nova aba. Se você chegou por um link de campanha, os parâmetros da campanha podem ser encaminhados ao Calendly. Calendly, LinkedIn e GitHub possuem políticas de privacidade próprias, que se aplicam quando você acessa esses serviços.',
      },
      {
        title: 'Seus direitos',
        body: 'Conforme o artigo 18 da LGPD, você pode solicitar confirmação do tratamento, acesso, correção, anonimização, bloqueio, eliminação e portabilidade dos seus dados, além de informações sobre compartilhamento. Você também pode se opor ao tratamento e apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD). Para exercer esses direitos, entre em contato por e-mail.',
      },
      {
        title: 'Alterações desta política',
        body: 'Esta política pode ser atualizada quando o site mudar. A data no início desta página indica a revisão mais recente.',
      },
    ],
    notice: 'Ao enviar este formulário, você declara estar ciente de que seus dados serão usados para responder à sua mensagem, conforme descrito na',
  },
  es: {
    title: 'Política de privacidad',
    description: 'Cómo este portafolio recopila, utiliza, almacena y protege los datos personales.',
    updated: 'Última actualización: 26 de diciembre de 2026',
    intro:
      'Esta política explica cómo Thiago Pivatto, responsable de los datos personales tratados en este sitio, gestiona dichos datos de acuerdo con la Ley General de Protección de Datos de Brasil (LGPD, Ley n.º 13.709/2018).',
    sections: [
      {
        title: 'Datos recopilados',
        body: 'Al utilizar el formulario de contacto, proporcionas tu nombre, dirección de correo electrónico y mensaje y, opcionalmente, tu empresa. El formulario también envía el idioma de la página. Evita incluir datos personales sensibles o información confidencial en tu mensaje.',
      },
      {
        title: 'Finalidad y base legal',
        body: 'Los datos de contacto se utilizan para responder a tu mensaje y, cuando corresponda, hablar sobre oportunidades profesionales o preparar un contrato. El tratamiento se basa en procedimientos preliminares relacionados con un contrato, a solicitud del titular (LGPD, art. 7, V), o en el interés legítimo de responder a consultas profesionales (art. 7, IX). Tus datos no se venden ni se utilizan con fines publicitarios.',
      },
      {
        title: 'Proveedores de servicios',
        body: 'El sitio está alojado en Vercel, que también proporciona estadísticas agregadas de audiencia y rendimiento mediante Vercel Web Analytics y Speed Insights. Los mensajes de contacto se envían mediante Resend. Cloudflare Turnstile puede utilizarse para evitar el spam, y Upstash puede procesar identificadores técnicos para limitar solicitudes repetidas. Los registros técnicos de errores se utilizan para diagnosticar fallos. Estos proveedores pueden tratar datos fuera de Brasil conforme a sus propias garantías.',
      },
      {
        title: 'Almacenamiento en el navegador',
        body: 'Tu navegador guarda la preferencia de tema en el almacenamiento local. El formulario de contacto guarda el borrador no enviado en el almacenamiento de la sesión para que no se pierda si se recarga la página; el borrador se elimina después de un envío correcto o al finalizar la sesión del navegador. También puede establecerse una cookie de preferencia de idioma. Este sitio no utiliza cookies publicitarias. Puedes borrar estos datos en la configuración del navegador.',
      },
      {
        title: 'Conservación',
        body: 'El sitio no mantiene una base de datos con los mensajes de contacto. Los mensajes recibidos por correo electrónico se conservan solo durante el tiempo necesario para responder, mantener la relación profesional resultante o cumplir obligaciones legales. Los datos técnicos de seguridad y de limitación de solicitudes son temporales. Puedes solicitar la eliminación de tus mensajes en cualquier momento, salvo que exista una obligación legal de conservarlos.',
      },
      {
        title: 'Enlaces externos',
        body: 'Al agendar una llamada, Calendly se abre en una nueva pestaña. Si llegaste mediante un enlace de campaña, los parámetros de la campaña pueden reenviarse a Calendly. Calendly, LinkedIn y GitHub tienen sus propias políticas de privacidad, que se aplican cuando visitas esos servicios.',
      },
      {
        title: 'Tus derechos',
        body: 'Según el artículo 18 de la LGPD, puedes solicitar la confirmación del tratamiento, el acceso, la corrección, la anonimización, el bloqueo, la eliminación y la portabilidad de tus datos, así como información sobre su comunicación a terceros. También puedes oponerte al tratamiento y presentar una reclamación ante la Autoridad Nacional de Protección de Datos de Brasil (ANPD). Para ejercer estos derechos, contáctame por correo electrónico.',
      },
      {
        title: 'Cambios en esta política',
        body: 'Esta política puede actualizarse cuando cambie el sitio. La fecha al inicio de esta página indica la revisión más reciente.',
      },
    ],
    notice: 'Al enviar este formulario, reconoces que tus datos se utilizarán para responder a tu mensaje, según se describe en la',
  },
};
