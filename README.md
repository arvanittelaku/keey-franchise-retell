# KEEY Franchise Voice Agent

A production-ready voice agent system for KEEY Franchise that handles inbound and outbound calls, integrates with GoHighLevel (GHL) for CRM and calendar management, and uses Retell AI for voice interactions.

## 🚀 Features

- **Inbound Call Handling**: Automatically handles incoming calls, qualifies leads, and books discovery calls
- **Outbound Call Handling**: Calls leads who filled out forms, engages them, and books discovery calls
- **GHL Integration**: Full integration with GoHighLevel for contacts, calendar, appointments, and custom fields
- **Retell AI Integration**: Voice agent powered by Retell AI with natural conversation flow
- **Dynamic Variables**: Automatically injects phone numbers, emails, and names from form submissions
- **Calendar Management**: Checks availability, books appointments, and handles rescheduling
- **Qualification Data Collection**: Collects and saves interested city, timeline, and investment capacity
- **Error Handling**: Comprehensive error handling with retry logic and user-friendly messages

## 📋 Prerequisites

- Node.js >= 18.0.0
- GoHighLevel account with API access
- Retell AI account
- Environment variables configured (see `.env.example`)

## 🔧 Installation

1. Clone the repository:
```bash
git clone https://github.com/arvanittelaku/keey-franchise-retell.git
cd keey-franchise-retell
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables:
```bash
cp .env.example .env
# Edit .env with your credentials
```

## ⚙️ Configuration

### Environment Variables

Create a `.env` file with the following variables:

```
# GoHighLevel Configuration
GHL_API_KEY=your_ghl_api_key
GHL_LOCATION_ID=your_location_id
GHL_CALENDAR_ID=your_calendar_id

# Retell AI Configuration
RETELL_API_KEY=your_retell_api_key

# Server Configuration
PORT=3000
NODE_ENV=production
```

### Retell AI Setup

1. Create agents in Retell AI dashboard:
   - **Inbound Agent**: For handling incoming calls
   - **Outbound Agent**: For calling leads who filled forms
   - **Confirmation Agent**: For appointment confirmations

2. Configure webhooks in Retell:
   - Function calls: `https://your-domain.com/webhooks/retell`
   - Call status updates: `https://your-domain.com/webhooks/retell`

### GoHighLevel Setup

1. Create custom fields in GHL:
   - `Interested City`
   - `Timeline`
   - `Investment Capacity`
   - `Qualification Status`
   - `Call Status`
   - `Appointment Status`

2. Configure workflows:
   - Set up webhook to trigger Retell calls: `https://your-domain.com/webhooks/ghl`

## 🏃 Running the Application

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

## 📁 Project Structure

```
├── config/              # Configuration files
├── middleware/          # Express middleware
├── routes/              # API routes
│   └── ghl-webhook.js  # GHL webhook handler
├── services/            # Business logic
│   ├── ghl/            # GHL API services
│   │   ├── calendar.js # Calendar operations
│   │   ├── contacts.js # Contact management
│   │   └── ...
│   ├── functionHandler.js  # Function call handler
│   └── callStatusHandler.js # Call status management
├── webhooks/            # Webhook handlers
│   └── retell.js       # Retell webhook handler
├── scripts/             # Utility scripts
├── inbound-agent-prompt.txt   # Inbound agent prompt
├── outbound-agent-prompt.txt  # Outbound agent prompt
└── server.js           # Main server file
```

## 🔄 Workflow

### Inbound Call Flow
1. User calls the KEEY Franchise number
2. Retell routes to Inbound Agent
3. Agent qualifies lead (city, timeline, investment)
4. Agent checks calendar availability
5. Agent books discovery call
6. Appointment saved to GHL
7. Calendar invite sent to user

### Outbound Call Flow
1. Lead fills form on website
2. GHL webhook triggers Retell call
3. Retell routes to Outbound Agent with form data (email, name, phone)
4. Agent uses form data (doesn't re-ask)
5. Agent qualifies lead
6. Agent books discovery call
7. Appointment saved to GHL

## 🧪 Testing

### Test Without Voice
```bash
npm run test:agent
```

### Test Webhooks
```bash
npm run test:webhook
```

## 📝 Agent Prompts

The system uses carefully crafted prompts for each agent:
- **Inbound Agent**: Handles incoming calls, qualifies leads, books appointments
- **Outbound Agent**: Calls form submitters, uses form data, books appointments
- **Confirmation Agent**: Confirms appointments, handles rescheduling

See `inbound-agent-prompt.txt` and `outbound-agent-prompt.txt` for details.

## 🔒 Security

- Environment variables for sensitive data
- API key validation
- Input sanitization
- Error handling without exposing internals

## 📊 Monitoring

The system includes comprehensive logging:
- Function calls and parameters
- Webhook events
- Error tracking
- Call status updates

## 🐛 Troubleshooting

### Common Issues

1. **Phone number not auto-injected**: Check that `from_number` or `to_number` is available in Retell call context
2. **Email not found**: Ensure form data is passed via dynamic variables `{{email}}`
3. **Calendar booking fails**: Verify GHL calendar ID and API permissions
4. **Qualification data missing**: Check agent prompt includes mandatory fields

## 📚 Documentation

- [Production Readiness Guide](./PRODUCTION_READINESS_GUIDE.md)
- [Phone Number Auto-Protection](./PHONE_NUMBER_AUTO_PROTECTION.md)
- [Agent Prompt Fixes](./AGENT_PROMPT_FIXES.md)
- [Comprehensive Verification Guide](./COMPREHENSIVE_VERIFICATION_GUIDE.md)

## 🤝 Contributing

This is a private project. For issues or questions, contact the repository owner.

## 📄 License

Private - All rights reserved

## 🎯 Production Status

✅ **Production Ready** - All features tested and verified
- Email collection from form data
- False hope prevention
- Active listening and context retention
- Error handling
- Qualification data collection
- Calendar booking and management

---

**Last Updated**: January 2026
**Version**: 1.0.0
