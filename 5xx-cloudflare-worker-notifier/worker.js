/**
 * Cloudflare Worker: 5xx Error Slack Notifier
 * Monitors HTTP requests for 5xx errors and sends real-time Slack notifications
 * @version 1.0.0
 */

export default {
  async fetch(request, env, ctx) {
    const startTime = Date.now();
    
    try {
      const response = await fetch(request);
      const endTime = Date.now();
      const responseTime = endTime - startTime;
      
      if (response.status >= 500 && response.status < 600) {
        ctx.waitUntil(
          sendSlackNotification(request, response, env, responseTime)
        );
      }
      
      return response;
      
    } catch (error) {
      console.error('Worker error:', error);
      
      ctx.waitUntil(
        sendErrorNotification(request, error, env)
      );
      
      throw error;
    }
  }
};


async function sendSlackNotification(request, response, env, responseTime) {
  try {
    const notificationsEnabled = env.ENABLE_NOTIFICATIONS === 'true';
    
    if (!notificationsEnabled) {
      console.log('Notifications disabled, skipping alert');
      return;
    }
    
    if (!env.SLACK_WEBHOOK_URL) {
      console.error('SLACK_WEBHOOK_URL not configured');
      return;
    }
    
    const url = new URL(request.url);
    const method = request.method;
    const timestamp = new Date().toISOString();
    const userAgent = request.headers.get('user-agent') || 'Unknown';
    const referer = request.headers.get('referer') || 'Direct';
    const clientIP = request.headers.get('cf-connecting-ip') || 'Unknown';
    const cfRay = request.headers.get('cf-ray') || 'Unknown';
    const country = request.headers.get('cf-ipcountry') || 'Unknown';
    const statusCode = response.status;
    const statusText = response.statusText || getStatusText(statusCode);
    

    const environmentName = env.ENVIRONMENT_NAME || 'Production';
    
    const slackPayload = {
      text: `:rotating_light: *5xx Error Detected on ${environmentName}*`,
      attachments: [
        {
          color: 'danger',
          fallback: `${statusCode} ${statusText} - ${method} ${url.pathname}`,
          title: `${statusCode} ${statusText}`,
          title_link: url.href,
          fields: [
            {
              title: 'URL',
              value: `\`${url.href}\``,
              short: false
            },
            {
              title: 'Method',
              value: method,
              short: true
            },
            {
              title: 'Status Code',
              value: `${statusCode} ${statusText}`,
              short: true
            },
            {
              title: 'Timestamp',
              value: timestamp,
              short: true
            },
            {
              title: 'Response Time',
              value: `${responseTime}ms`,
              short: true
            },
            {
              title: 'Client IP',
              value: clientIP,
              short: true
            },
            {
              title: 'Country',
              value: country,
              short: true
            },
            {
              title: 'User Agent',
              value: userAgent.substring(0, 100) + (userAgent.length > 100 ? '...' : ''),
              short: false
            },
            {
              title: 'Referer',
              value: referer,
              short: false
            },
            {
              title: 'CF-Ray ID',
              value: cfRay,
              short: true
            },
            {
              title: 'Path',
              value: url.pathname + url.search,
              short: true
            }
          ],
          footer: 'Cloudflare 5xx Error Monitor',
          footer_icon: 'https://www.cloudflare.com/img/cf-facebook-card.png',
          ts: Math.floor(Date.now() / 1000)
        }
      ]
    };
    
    const slackResponse = await fetch(env.SLACK_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(slackPayload)
    });
    
    if (!slackResponse.ok) {
      console.error('Failed to send Slack notification:', slackResponse.status, await slackResponse.text());
    } else {
      console.log('Slack notification sent successfully for', statusCode, method, url.href);
    }
    
  } catch (error) {
    console.error('Error sending Slack notification:', error);
  }
}


async function sendErrorNotification(request, error, env) {
  try {
    if (!env.SLACK_WEBHOOK_URL) {
      return;
    }
    
    const url = new URL(request.url);
    const timestamp = new Date().toISOString();
    const environmentName = env.ENVIRONMENT_NAME || 'Production';
    
    const slackPayload = {
      text: `:rotating_light: *Critical Worker Error on ${environmentName}* :rotating_light:`,
      attachments: [
        {
          color: 'danger',
          title: 'Origin Connection Failed',
          fields: [
            {
              title: 'URL',
              value: `\`${url.href}\``,
              short: false
            },
            {
              title: 'Error',
              value: error.message || 'Unknown error',
              short: false
            },
            {
              title: 'Timestamp',
              value: timestamp,
              short: true
            }
          ],
          footer: 'Cloudflare 5xx Error Monitor',
          ts: Math.floor(Date.now() / 1000)
        }
      ]
    };
    
    await fetch(env.SLACK_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(slackPayload)
    });
    
  } catch (err) {
    console.error('Error sending error notification:', err);
  }
}

function getStatusText(statusCode) {
  const statusTexts = {
    500: 'Internal Server Error',
    501: 'Not Implemented',
    502: 'Bad Gateway',
    503: 'Service Unavailable',
    504: 'Gateway Timeout',
    505: 'HTTP Version Not Supported',
    506: 'Variant Also Negotiates',
    507: 'Insufficient Storage',
    508: 'Loop Detected',
    509: 'Bandwidth Limit Exceeded',
    510: 'Not Extended',
    511: 'Network Authentication Required'
  };
  
  return statusTexts[statusCode] || 'Server Error';
}

