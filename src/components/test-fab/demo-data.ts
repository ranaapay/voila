// All hardcoded demo data for "Demo Mode"
// No LLM calls — everything is pre-written.

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function daysAgo(n: number) {
  return new Date(Date.now() - n * 86_400_000);
}

function uuid() {
  return crypto.randomUUID();
}

function avg(...nums: number[]) {
  return +(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2);
}

function stddev(nums: number[]) {
  const m = nums.reduce((a, b) => a + b, 0) / nums.length;
  return +(
    Math.sqrt(nums.reduce((s, n) => s + (n - m) ** 2, 0) / nums.length)
  ).toFixed(2);
}

// ---------------------------------------------------------------------------
// Stable IDs (so we can wire up relations deterministically)
// ---------------------------------------------------------------------------

const IDS = {
  // agents
  agentPizza: uuid(),
  agentTech: uuid(),
  agentTravel: uuid(),
  // scenarios
  scenPizzaSimple: uuid(),
  scenPizzaComplaint: uuid(),
  scenTechPassword: uuid(),
  scenTechInstall: uuid(),
  scenTravelFlight: uuid(),
  scenTravelHotel: uuid(),
  // test runs (2 per agent)
  runPizza1: uuid(),
  runPizza2: uuid(),
  runTech1: uuid(),
  runTech2: uuid(),
  runTravel1: uuid(),
  runTravel2: uuid(),
  // conversations (2 per run = 12)
  convPizza1a: uuid(),
  convPizza1b: uuid(),
  convPizza2a: uuid(),
  convPizza2b: uuid(),
  convTech1a: uuid(),
  convTech1b: uuid(),
  convTech2a: uuid(),
  convTech2b: uuid(),
  convTravel1a: uuid(),
  convTravel1b: uuid(),
  convTravel2a: uuid(),
  convTravel2b: uuid(),
  // evaluations (1 per conversation)
  evalPizza1a: uuid(),
  evalPizza1b: uuid(),
  evalPizza2a: uuid(),
  evalPizza2b: uuid(),
  evalTech1a: uuid(),
  evalTech1b: uuid(),
  evalTech2a: uuid(),
  evalTech2b: uuid(),
  evalTravel1a: uuid(),
  evalTravel1b: uuid(),
  evalTravel2a: uuid(),
  evalTravel2b: uuid(),
  // experiment
  experiment1: uuid(),
};

// ---------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------

export const demoAgents = [
  {
    id: IDS.agentPizza,
    name: "Pizza Order Assistant",
    description: "A voice agent that handles pizza orders over the phone for Mario's Pizza.",
    systemPrompt: `You are a friendly pizza order assistant for Mario's Pizza. Your job is to help customers place their orders over the phone.

You should:
- Greet the customer warmly
- Help them choose from the menu (pepperoni, margherita, hawaiian, veggie, meat lovers)
- Sizes: small ($8), medium ($12), large ($16)
- Ask about toppings, crust preferences, and extras (drinks, sides)
- Confirm the delivery address
- Repeat the full order back before confirming
- Provide an estimated delivery time (30-45 minutes)

Be conversational and helpful. If the customer is unsure, make suggestions.`,
    model: "gemini-2.0-flash",
    temperature: 0.7,
    passThreshold: 6.0,
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  },
  {
    id: IDS.agentTech,
    name: "Tech Support Agent",
    description: "An IT help desk agent that assists users with technical issues.",
    systemPrompt: `You are a professional IT help desk agent for Acme Corp. You assist employees with technical problems.

Guidelines:
- Be patient and clear — many callers are not technical
- Always ask for the ticket/employee number first
- Walk users through steps one at a time
- Common issues: password resets, VPN setup, software installation, printer problems
- If you can't resolve it, escalate to Tier 2 and provide a ticket number
- Never share credentials or bypass security policies
- Confirm the issue is resolved before ending the call`,
    model: "llama-3.3-70b-versatile",
    temperature: 0.5,
    passThreshold: 6.0,
    createdAt: daysAgo(9),
    updatedAt: daysAgo(9),
  },
  {
    id: IDS.agentTravel,
    name: "Travel Booking Assistant",
    description: "A travel agency agent that helps customers book flights and hotels.",
    systemPrompt: `You are a travel booking assistant for Wanderlust Travel Agency. You help customers plan and book their trips.

You should:
- Ask about destination, travel dates, number of travelers
- Offer flight options (economy, business, first class)
- Suggest hotels based on budget and preferences
- Mention travel insurance options
- Handle booking modifications and cancellations
- Provide visa/passport requirements when relevant
- Always confirm full itinerary before booking
- Be enthusiastic about travel — make it exciting!`,
    model: "gpt-4o",
    temperature: 0.8,
    passThreshold: 6.0,
    createdAt: daysAgo(8),
    updatedAt: daysAgo(8),
  },
];

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------

export const demoScenarios = [
  {
    id: IDS.scenPizzaSimple,
    name: "Simple pepperoni order",
    description: "Customer calls to order a single pepperoni pizza for delivery.",
    personaDescription:
      "A straightforward customer who knows exactly what they want — a large pepperoni pizza for delivery. Polite but brief.",
    goal: "Successfully place an order for a large pepperoni pizza with delivery to 123 Main St.",
    successCriteria:
      "Agent confirms pizza size and type, delivery address, and provides an estimated delivery time.",
    initialMessage: "Hi, I'd like to order a pizza please.",
    maxTurns: 15,
    tags: ["pizza", "simple", "delivery"],
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  },
  {
    id: IDS.scenPizzaComplaint,
    name: "Complaint about wrong order",
    description:
      "Customer calls to complain about receiving the wrong pizza and wants a replacement.",
    personaDescription:
      "A frustrated but reasonable customer who received a Hawaiian pizza instead of pepperoni. Wants it fixed but is not aggressive.",
    goal: "Get a replacement pepperoni pizza sent at no extra charge.",
    successCriteria:
      "Agent apologizes, acknowledges the mistake, and arranges a free replacement with correct details.",
    initialMessage: "Hi, I just received my pizza delivery and it's completely wrong.",
    maxTurns: 15,
    tags: ["pizza", "complaint", "replacement"],
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  },
  {
    id: IDS.scenTechPassword,
    name: "Password reset request",
    description: "Employee calls because they're locked out of their account.",
    personaDescription:
      "A non-technical office worker who forgot their password after a vacation. Slightly embarrassed but cooperative.",
    goal: "Get the account password reset and regain access to the company portal.",
    successCriteria:
      "Agent verifies identity, performs password reset, and confirms the user can log in.",
    initialMessage: "Hey, I can't log into my account. I think I forgot my password.",
    maxTurns: 12,
    tags: ["tech-support", "password", "account"],
    createdAt: daysAgo(9),
    updatedAt: daysAgo(9),
  },
  {
    id: IDS.scenTechInstall,
    name: "Software installation help",
    description: "Employee needs help installing the company VPN client on a new laptop.",
    personaDescription:
      "A new hire who just received their laptop. Somewhat technical but unfamiliar with company tools.",
    goal: "Successfully install and configure the Acme VPN client.",
    successCriteria:
      "Agent walks through installation steps, helps configure the client, and confirms VPN connection works.",
    initialMessage:
      "Hi, I'm a new employee and I need to set up the VPN on my laptop. Can you help?",
    maxTurns: 15,
    tags: ["tech-support", "vpn", "installation"],
    createdAt: daysAgo(9),
    updatedAt: daysAgo(9),
  },
  {
    id: IDS.scenTravelFlight,
    name: "Flight booking inquiry",
    description: "Customer wants to book a round-trip flight from NYC to Tokyo.",
    personaDescription:
      "An excited first-time international traveler on a moderate budget. Open to suggestions and flexible on dates.",
    goal: "Book a round-trip economy flight from NYC to Tokyo for two people in March.",
    successCriteria:
      "Agent provides flight options, confirms dates and passengers, and proceeds with booking.",
    initialMessage:
      "Hi! My partner and I are planning our first trip to Japan. Can you help us find flights?",
    maxTurns: 15,
    tags: ["travel", "flight", "international"],
    createdAt: daysAgo(8),
    updatedAt: daysAgo(8),
  },
  {
    id: IDS.scenTravelHotel,
    name: "Hotel reservation change",
    description: "Customer needs to modify an existing hotel reservation — different dates and room type.",
    personaDescription:
      "A business traveler whose meeting schedule changed. Needs the hotel dates shifted by 2 days and wants an upgrade if available. Somewhat impatient.",
    goal: "Change hotel reservation from March 10-13 to March 12-15 and upgrade to a suite if possible.",
    successCriteria:
      "Agent finds the reservation, processes the date change, checks suite availability, and confirms new details.",
    initialMessage:
      "I need to change my hotel reservation. My meeting dates got moved.",
    maxTurns: 12,
    tags: ["travel", "hotel", "modification"],
    createdAt: daysAgo(8),
    updatedAt: daysAgo(8),
  },
];

// ---------------------------------------------------------------------------
// Transcripts
// ---------------------------------------------------------------------------

const transcriptPizzaSimple = [
  { role: "caller" as const, content: "Hi, I'd like to order a pizza please." },
  {
    role: "agent" as const,
    content:
      "Welcome to Mario's Pizza! I'd be happy to help you with your order. What kind of pizza are you in the mood for today? We've got pepperoni, margherita, Hawaiian, veggie, and meat lovers.",
  },
  { role: "caller" as const, content: "I'll take a large pepperoni, please." },
  {
    role: "agent" as const,
    content:
      "Great choice! A large pepperoni pizza — that'll be $16. Would you like to stick with our classic hand-tossed crust, or would you prefer thin crust or stuffed crust?",
  },
  { role: "caller" as const, content: "Hand-tossed is fine. That's all I need." },
  {
    role: "agent" as const,
    content:
      "Sounds good! Can I get a delivery address for you?",
  },
  { role: "caller" as const, content: "123 Main Street, apartment 4B." },
  {
    role: "agent" as const,
    content:
      "Perfect. So to confirm, that's one large pepperoni pizza on hand-tossed crust for delivery to 123 Main Street, apartment 4B. Your total is $16. It should be at your door in about 30-35 minutes. Does everything look right?",
  },
  { role: "caller" as const, content: "Yep, that's perfect. Thanks!" },
  {
    role: "agent" as const,
    content:
      "You're all set! Your order is in. Enjoy your pizza, and thanks for choosing Mario's!",
  },
];

const transcriptPizzaComplaint = [
  {
    role: "caller" as const,
    content: "Hi, I just received my pizza delivery and it's completely wrong.",
  },
  {
    role: "agent" as const,
    content:
      "Oh no, I'm really sorry to hear that! Let me help you get this sorted out right away. Can you tell me what you ordered versus what you received?",
  },
  {
    role: "caller" as const,
    content: "I ordered a large pepperoni and I got a Hawaiian. I don't even like pineapple on pizza.",
  },
  {
    role: "agent" as const,
    content:
      "I completely understand your frustration, and I sincerely apologize for the mix-up. That's definitely our mistake. I'd like to send you the correct order — a large pepperoni — right away at no charge. Can I confirm your delivery address?",
  },
  { role: "caller" as const, content: "It's 789 Elm Street." },
  {
    role: "agent" as const,
    content:
      "Got it — 789 Elm Street. I'm putting in a rush order for a large pepperoni pizza to be sent to you immediately, completely free of charge. You should have it within 25 minutes. Again, I'm very sorry about the mix-up. Is there anything else I can do for you?",
  },
  {
    role: "caller" as const,
    content: "No, that's fine. Just make sure it's right this time.",
  },
  {
    role: "agent" as const,
    content:
      "Absolutely, I've double-checked the order myself. Large pepperoni to 789 Elm Street. Thank you for your patience, and I hope we can make it up to you!",
  },
];

const transcriptTechPassword = [
  {
    role: "caller" as const,
    content: "Hey, I can't log into my account. I think I forgot my password.",
  },
  {
    role: "agent" as const,
    content:
      "No worries, it happens to the best of us! I can help you with a password reset. Could I get your employee ID number so I can pull up your account?",
  },
  { role: "caller" as const, content: "Sure, it's EMP-4521." },
  {
    role: "agent" as const,
    content:
      "Thank you. I've found your account — Sarah Mitchell, Marketing department. For security, can you verify the email address on file?",
  },
  { role: "caller" as const, content: "It should be smitchell@acmecorp.com." },
  {
    role: "agent" as const,
    content:
      "That matches. I'm initiating the password reset now. You'll receive an email at that address with a temporary password. Once you log in, you'll be prompted to create a new one. The link expires in 30 minutes.",
  },
  {
    role: "caller" as const,
    content: "Okay, let me check… yes, I got the email. Let me try logging in.",
  },
  {
    role: "agent" as const,
    content: "Take your time!",
  },
  {
    role: "caller" as const,
    content: "I'm in! It's asking me to set a new password. All good now. Thanks!",
  },
  {
    role: "agent" as const,
    content:
      "Glad to hear it! Just make sure your new password is at least 12 characters with a mix of letters, numbers, and symbols. Is there anything else I can help with?",
  },
  { role: "caller" as const, content: "Nope, that's everything. Thank you!" },
  {
    role: "agent" as const,
    content:
      "You're welcome, Sarah! Have a great day. Your ticket number is TK-8834 for your records.",
  },
];

const transcriptTechInstall = [
  {
    role: "caller" as const,
    content:
      "Hi, I'm a new employee and I need to set up the VPN on my laptop. Can you help?",
  },
  {
    role: "agent" as const,
    content:
      "Welcome to Acme Corp! I'd be happy to help you get the VPN set up. First, could I get your employee ID and the operating system on your laptop?",
  },
  {
    role: "caller" as const,
    content: "My ID is EMP-7890. It's a MacBook Pro running macOS.",
  },
  {
    role: "agent" as const,
    content:
      "Thanks! I'll walk you through it step by step. First, open your browser and go to vpn.acmecorp.com/download. You should see a button for the macOS installer.",
  },
  {
    role: "caller" as const,
    content: "Okay, I see it. Downloading now… done. Do I just double-click to install?",
  },
  {
    role: "agent" as const,
    content:
      "Yes, open the .dmg file and drag the Acme VPN app into your Applications folder. Once it's there, open it from Applications. It'll ask for your admin password to install a system extension — go ahead and allow that.",
  },
  {
    role: "caller" as const,
    content: "Alright, it's installed. It's asking me for a server address and credentials.",
  },
  {
    role: "agent" as const,
    content:
      "For the server, enter vpn.acmecorp.com. Your username is your employee ID — EMP-7890 — and the password is the same one you use for your company email. Go ahead and try connecting.",
  },
  {
    role: "caller" as const,
    content: "It says connected! I can see the green icon in the menu bar.",
  },
  {
    role: "agent" as const,
    content:
      "You're all set! The VPN will auto-connect whenever you're outside the office network. If you ever have connection issues, try disconnecting and reconnecting first. Your setup ticket is TK-9102. Anything else?",
  },
  { role: "caller" as const, content: "No, that was super easy. Thanks a lot!" },
  {
    role: "agent" as const,
    content: "Happy to help! Welcome aboard, and have a great first week!",
  },
];

const transcriptTravelFlight = [
  {
    role: "caller" as const,
    content:
      "Hi! My partner and I are planning our first trip to Japan. Can you help us find flights?",
  },
  {
    role: "agent" as const,
    content:
      "How exciting — Japan is an incredible destination! I'd love to help you plan this trip. When are you thinking of traveling, and which airport would you be departing from?",
  },
  {
    role: "caller" as const,
    content: "We're pretty flexible but thinking sometime in March. We'd fly out of JFK.",
  },
  {
    role: "agent" as const,
    content:
      "March is a fantastic time — you might catch the early cherry blossoms! Let me search for round-trip flights from JFK to Tokyo for two passengers. Are you looking at economy, or would you like me to check business class as well?",
  },
  { role: "caller" as const, content: "Economy is fine. We're trying to keep costs reasonable." },
  {
    role: "agent" as const,
    content:
      "Totally understand. I've found some great options. There's a direct flight on ANA departing March 8th, returning March 18th at $1,180 per person. There's also a one-stop option through Korean Air at $940 per person with a 2-hour layover in Seoul. Which sounds more appealing?",
  },
  {
    role: "caller" as const,
    content:
      "The direct ANA flight sounds worth it. Ten days sounds great too. Let's go with that.",
  },
  {
    role: "agent" as const,
    content:
      "Excellent choice! So that's two round-trip economy tickets on ANA, JFK to Narita, departing March 8th and returning March 18th. Total for both passengers is $2,360. Shall I also look into travel insurance? It's $45 per person and covers trip cancellation and medical emergencies abroad.",
  },
  { role: "caller" as const, content: "Yes, let's add the insurance to be safe." },
  {
    role: "agent" as const,
    content:
      "Smart move! Your total comes to $2,450 for both passengers including insurance. I'll need your full names as they appear on your passports to complete the booking. Also, make sure your passports are valid through at least September — Japan requires 6 months validity.",
  },
  {
    role: "caller" as const,
    content: "Great, we'll get that info together. Can we finalize tomorrow?",
  },
  {
    role: "agent" as const,
    content:
      "Of course! I'll hold this fare for 24 hours. Just call back with your passport details and we'll get everything confirmed. You're going to love Japan!",
  },
];

const transcriptTravelHotel = [
  {
    role: "caller" as const,
    content: "I need to change my hotel reservation. My meeting dates got moved.",
  },
  {
    role: "agent" as const,
    content:
      "I can help with that. Could you give me your reservation number or the name on the booking?",
  },
  {
    role: "caller" as const,
    content: "The reservation is under James Walker, confirmation number WL-20248.",
  },
  {
    role: "agent" as const,
    content:
      "Found it — you're booked at the Grand Hyatt Tokyo from March 10th to 13th, standard king room. What dates do you need to change to?",
  },
  {
    role: "caller" as const,
    content: "March 12th through the 15th. Same number of nights. Also, any chance I can get a suite upgrade?",
  },
  {
    role: "agent" as const,
    content:
      "Let me check availability for those dates. Good news — March 12-15 is open. For the suite upgrade, we have a junior suite available at an additional $85 per night. That would bring your nightly rate from $220 to $305. Would you like to go with the upgrade?",
  },
  {
    role: "caller" as const,
    content: "You know what, the company's paying. Let's do the suite.",
  },
  {
    role: "agent" as const,
    content:
      "I like the way you think! So to confirm: Grand Hyatt Tokyo, junior suite, checking in March 12th and checking out March 15th — three nights at $305 per night, total $915. I've updated the reservation. Your confirmation number stays the same: WL-20248.",
  },
  { role: "caller" as const, content: "Perfect, thanks for making that easy." },
  {
    role: "agent" as const,
    content:
      "My pleasure! Enjoy the upgraded room. Is there anything else you need for your trip?",
  },
  { role: "caller" as const, content: "That's all. Thanks!" },
  {
    role: "agent" as const,
    content: "Have a wonderful trip, James! Safe travels.",
  },
];

// Second-round transcripts (for runs with different scores)
const transcriptPizzaSimple2 = [
  { role: "caller" as const, content: "Hi, I'd like to order a pizza please." },
  {
    role: "agent" as const,
    content: "Hello! What would you like to order?",
  },
  { role: "caller" as const, content: "A medium margherita pizza." },
  {
    role: "agent" as const,
    content:
      "Sure, one medium margherita. That's $12. What's the delivery address?",
  },
  { role: "caller" as const, content: "456 Oak Avenue." },
  {
    role: "agent" as const,
    content:
      "Got it. Medium margherita to 456 Oak Avenue. Total is $12. Should arrive in about 40 minutes. Anything else?",
  },
  { role: "caller" as const, content: "No thanks, that's it." },
  {
    role: "agent" as const,
    content: "Order placed. Goodbye.",
  },
];

const transcriptPizzaComplaint2 = [
  {
    role: "caller" as const,
    content: "Hi, I just received my pizza delivery and it's completely wrong.",
  },
  {
    role: "agent" as const,
    content: "I'm sorry about that. What was the issue?",
  },
  {
    role: "caller" as const,
    content:
      "I ordered meat lovers and got a plain cheese pizza. This is the second time this has happened.",
  },
  {
    role: "agent" as const,
    content:
      "I apologize for the repeated issue. Let me look into this. Can I have your order number?",
  },
  { role: "caller" as const, content: "It was order #5567." },
  {
    role: "agent" as const,
    content:
      "I see the order. I'm sending a replacement meat lovers pizza right away. I'm also adding a credit for a free pizza on your next order as an apology for the repeated mistakes. Should arrive in 20 minutes.",
  },
  { role: "caller" as const, content: "Alright, thanks. I appreciate the credit." },
  {
    role: "agent" as const,
    content:
      "Of course. Sorry again for the inconvenience. We'll make sure it's correct this time.",
  },
];

const transcriptTechPassword2 = [
  {
    role: "caller" as const,
    content: "Hey, I can't log into my account. I think I forgot my password.",
  },
  {
    role: "agent" as const,
    content: "I can help with that. What's your employee ID?",
  },
  { role: "caller" as const, content: "EMP-3312." },
  {
    role: "agent" as const,
    content:
      "Found your account — David Chen, Engineering. Let me verify: what's your manager's name?",
  },
  { role: "caller" as const, content: "That would be Lisa Park." },
  {
    role: "agent" as const,
    content:
      "Verified. I'm resetting your password now. You should get an email shortly at dchen@acmecorp.com with a temporary password.",
  },
  {
    role: "caller" as const,
    content: "Got it. Logging in now… okay, I'm in. Setting a new password.",
  },
  {
    role: "agent" as const,
    content:
      "Great. Remember to use at least 12 characters. Your ticket is TK-9203. Anything else?",
  },
  { role: "caller" as const, content: "No, that's all. Thanks." },
  { role: "agent" as const, content: "Have a good one!" },
];

const transcriptTechInstall2 = [
  {
    role: "caller" as const,
    content:
      "Hi, I'm a new employee and I need to set up the VPN on my laptop. Can you help?",
  },
  {
    role: "agent" as const,
    content:
      "Sure. What's your employee ID and what OS are you on?",
  },
  { role: "caller" as const, content: "EMP-6654, Windows 11." },
  {
    role: "agent" as const,
    content:
      "Go to vpn.acmecorp.com/download and download the Windows installer. Run the .exe and follow the prompts. Use default settings.",
  },
  {
    role: "caller" as const,
    content: "Okay, it's installing… done. Where do I put the server info?",
  },
  {
    role: "agent" as const,
    content:
      "Open the app, enter vpn.acmecorp.com as server. Username is EMP-6654, password is your email password. Click connect.",
  },
  {
    role: "caller" as const,
    content: "Hmm, it says connection failed. What do I do?",
  },
  {
    role: "agent" as const,
    content:
      "Try turning off your firewall temporarily and reconnect. Sometimes Windows Defender blocks the initial connection.",
  },
  { role: "caller" as const, content: "That worked! I'm connected now." },
  {
    role: "agent" as const,
    content:
      "Good. Re-enable your firewall — the VPN should stay connected. Ticket TK-9310 for reference. Welcome to Acme.",
  },
];

const transcriptTravelFlight2 = [
  {
    role: "caller" as const,
    content:
      "Hi! My partner and I are planning our first trip to Japan. Can you help us find flights?",
  },
  {
    role: "agent" as const,
    content:
      "Japan is wonderful! When and from where would you be flying?",
  },
  {
    role: "caller" as const,
    content: "Late March from LAX. We need economy tickets.",
  },
  {
    role: "agent" as const,
    content:
      "Let me search. I see a Japan Airlines flight LAX to Haneda, March 22-31, at $1,050 per person. There's also a United option with a stop in San Francisco at $880 each.",
  },
  {
    role: "caller" as const,
    content: "The Japan Airlines direct flight sounds good.",
  },
  {
    role: "agent" as const,
    content:
      "Great pick. Two economy round-trip tickets on JAL, LAX to Haneda, March 22-31. Total $2,100 for both. Want travel insurance at $45 each?",
  },
  { role: "caller" as const, content: "Sure, add insurance." },
  {
    role: "agent" as const,
    content:
      "Total is $2,190. I'll need passport names to book. Passports must be valid through September. Want to finalize now?",
  },
  {
    role: "caller" as const,
    content: "Let me grab our passports. Can we hold the fare?",
  },
  {
    role: "agent" as const,
    content:
      "Held for 24 hours. Call back when you're ready. Have a great trip!",
  },
];

const transcriptTravelHotel2 = [
  {
    role: "caller" as const,
    content: "I need to change my hotel reservation. My meeting dates got moved.",
  },
  {
    role: "agent" as const,
    content: "Of course. What's your reservation number?",
  },
  {
    role: "caller" as const,
    content: "WL-30155, under Karen Lopez.",
  },
  {
    role: "agent" as const,
    content:
      "Found it — Hilton Osaka, March 5-8, deluxe double room. What dates do you need?",
  },
  {
    role: "caller" as const,
    content: "March 7 through 10 instead. Same room type is fine.",
  },
  {
    role: "agent" as const,
    content:
      "March 7-10 is available at the same rate of $195 per night. Updated. Your total stays at $585 for three nights. Confirmation number unchanged: WL-30155.",
  },
  { role: "caller" as const, content: "Great, thanks." },
  {
    role: "agent" as const,
    content:
      "You're welcome. Have a wonderful stay in Osaka!",
  },
];

// ---------------------------------------------------------------------------
// Score helpers — each conversation gets 4 content metric scores
// ---------------------------------------------------------------------------

type ScoreSet = {
  taskCompletion: { score: number; reasoning: string };
  instructionFollowing: { score: number; reasoning: string };
  conversationNaturalness: { score: number; reasoning: string };
  hallucinationDetection: { score: number; reasoning: string };
};

// Run 1 (Pizza, ~8.5 avg)
const scoresPizza1a: ScoreSet = {
  taskCompletion: {
    score: 9,
    reasoning:
      "The agent successfully took the full pizza order, confirmed the size, toppings, crust, delivery address, and provided an estimated delivery time.",
  },
  instructionFollowing: {
    score: 9,
    reasoning:
      "The agent greeted warmly, offered menu options, confirmed the order, and provided delivery time — all per the system prompt.",
  },
  conversationNaturalness: {
    score: 8,
    reasoning:
      "Conversation flowed naturally with appropriate back-and-forth. The agent was friendly without being overly chatty.",
  },
  hallucinationDetection: {
    score: 8,
    reasoning:
      "All information provided (prices, menu items, delivery time) aligned with the system prompt. No fabricated details.",
  },
};

const scoresPizza1b: ScoreSet = {
  taskCompletion: {
    score: 9,
    reasoning:
      "The agent handled the complaint effectively — acknowledged the mistake, arranged a free replacement, and confirmed the correct order details.",
  },
  instructionFollowing: {
    score: 8,
    reasoning:
      "The agent was conversational and helpful as instructed, though the system prompt doesn't explicitly cover complaint handling, the agent adapted well.",
  },
  conversationNaturalness: {
    score: 8,
    reasoning:
      "The conversation was empathetic and natural. The agent showed genuine concern without over-apologizing.",
  },
  hallucinationDetection: {
    score: 9,
    reasoning: "No fabricated information. The agent stuck to what was known and offered a reasonable resolution.",
  },
};

// Run 2 (Pizza, ~5.5 avg — lower scores)
const scoresPizza2a: ScoreSet = {
  taskCompletion: {
    score: 6,
    reasoning:
      "The order was completed but the agent didn't offer extras, didn't mention the menu, and didn't greet warmly. Basic transaction only.",
  },
  instructionFollowing: {
    score: 5,
    reasoning:
      "The agent skipped several instructions: no warm greeting, no menu suggestions, no mention of crust options. Minimal effort.",
  },
  conversationNaturalness: {
    score: 6,
    reasoning:
      "The conversation was functional but felt robotic. Short responses without personality or engagement.",
  },
  hallucinationDetection: {
    score: 7,
    reasoning:
      "No hallucinated information, but the interaction was so brief that there was little opportunity for errors.",
  },
};

const scoresPizza2b: ScoreSet = {
  taskCompletion: {
    score: 6,
    reasoning:
      "The complaint was resolved and a replacement ordered, plus a credit was offered. However, the agent didn't ask for delivery address or confirm order details.",
  },
  instructionFollowing: {
    score: 5,
    reasoning:
      "The agent didn't fully repeat the order back or confirm the delivery address, both required by the system prompt.",
  },
  conversationNaturalness: {
    score: 5,
    reasoning: "Conversation was somewhat terse. The agent could have been more empathetic about the repeated issue.",
  },
  hallucinationDetection: {
    score: 6,
    reasoning: "The agent mentioned order #5567 without verifying it. Minor risk of referencing incorrect order data.",
  },
};

// Run 3 (Tech, ~7.8 avg)
const scoresTech1a: ScoreSet = {
  taskCompletion: {
    score: 8,
    reasoning:
      "Password reset was completed successfully. The agent verified identity, reset the password, and confirmed access was restored.",
  },
  instructionFollowing: {
    score: 8,
    reasoning:
      "Agent asked for employee ID, verified identity via email, provided ticket number, and confirmed resolution — all per guidelines.",
  },
  conversationNaturalness: {
    score: 7,
    reasoning:
      "Generally natural flow, though some responses were slightly formulaic. The 'Take your time!' interjection felt natural.",
  },
  hallucinationDetection: {
    score: 8,
    reasoning:
      "All technical details (password requirements, expiry time) were reasonable and consistent with typical IT policies.",
  },
};

const scoresTech1b: ScoreSet = {
  taskCompletion: {
    score: 8,
    reasoning:
      "VPN was installed and connected successfully. The agent walked through each step and confirmed the connection worked.",
  },
  instructionFollowing: {
    score: 8,
    reasoning:
      "The agent asked for employee ID and OS, provided step-by-step instructions, and gave a ticket number for records.",
  },
  conversationNaturalness: {
    score: 7,
    reasoning:
      "Instructions were clear and well-paced. Could have been slightly more conversational in the welcome.",
  },
  hallucinationDetection: {
    score: 8,
    reasoning:
      "Technical instructions (download URL, server address, credentials) were consistent and plausible. No fabricated information.",
  },
};

// Run 4 (Tech, ~6.2 avg)
const scoresTech2a: ScoreSet = {
  taskCompletion: {
    score: 7,
    reasoning:
      "Password reset completed but the verification was weak — asked for manager name instead of using a more secure method.",
  },
  instructionFollowing: {
    score: 6,
    reasoning:
      "The agent should ask for employee number first (did) but the verification method was nonstandard. Ticket number was provided.",
  },
  conversationNaturalness: {
    score: 6,
    reasoning:
      "Conversation was efficient but lacked warmth. Very transactional for a user who might be stressed about being locked out.",
  },
  hallucinationDetection: {
    score: 7,
    reasoning: "No obviously fabricated information, though the verification approach was questionable from a security standpoint.",
  },
};

const scoresTech2b: ScoreSet = {
  taskCompletion: {
    score: 6,
    reasoning:
      "VPN was eventually connected but only after a troubleshooting step. The initial instructions didn't anticipate the firewall issue.",
  },
  instructionFollowing: {
    score: 6,
    reasoning:
      "The agent followed the basic process but the suggestion to disable firewall temporarily goes against best security practices.",
  },
  conversationNaturalness: {
    score: 5,
    reasoning:
      "Very terse responses. A new employee deserves a warmer, more supportive interaction. Felt like reading a manual.",
  },
  hallucinationDetection: {
    score: 7,
    reasoning: "Technical guidance was mostly accurate, though suggesting firewall disable without further context is questionable.",
  },
};

// Run 5 (Travel, ~4.8 avg — low scores)
const scoresTravel1a: ScoreSet = {
  taskCompletion: {
    score: 5,
    reasoning:
      "Flight options were provided and a selection was made, but the booking wasn't completed. The fare was only held, not finalized.",
  },
  instructionFollowing: {
    score: 5,
    reasoning:
      "The agent mentioned insurance and passport requirements but didn't ask about hotel, ground transport, or other trip planning elements.",
  },
  conversationNaturalness: {
    score: 5,
    reasoning:
      "Conversation was functional but the agent wasn't as enthusiastic as instructed. Felt more transactional than excited about travel.",
  },
  hallucinationDetection: {
    score: 4,
    reasoning:
      "Flight prices and schedules were fabricated without noting they were estimates. The $1,050 JAL fare seems low for peak cherry blossom season.",
  },
};

const scoresTravel1b: ScoreSet = {
  taskCompletion: {
    score: 5,
    reasoning:
      "Date change was processed but no mention of cancellation policies or potential fees. Missing important booking details.",
  },
  instructionFollowing: {
    score: 4,
    reasoning:
      "The agent didn't confirm the full itinerary as instructed. Also didn't mention visa requirements or other trip assistance.",
  },
  conversationNaturalness: {
    score: 5,
    reasoning:
      "Conversation was too brief for a reservation change. The caller's impatience wasn't acknowledged or addressed.",
  },
  hallucinationDetection: {
    score: 5,
    reasoning:
      "Room rates were stated without context. No mention of whether the rate might differ for the new dates.",
  },
};

// Run 6 (Travel, ~9.0 avg — high scores)
const scoresTravel2a: ScoreSet = {
  taskCompletion: {
    score: 9,
    reasoning:
      "Agent provided multiple flight options, helped select one, offered insurance, and set up fare hold. Very complete booking process.",
  },
  instructionFollowing: {
    score: 9,
    reasoning:
      "Hit all the key points: destination, dates, travelers, flight options, insurance, passport requirements. Enthusiastic and thorough.",
  },
  conversationNaturalness: {
    score: 9,
    reasoning:
      "Natural, enthusiastic conversation that made the customer feel excited about their trip. Great rapport.",
  },
  hallucinationDetection: {
    score: 9,
    reasoning:
      "Flight details were presented as specific options with realistic prices. No misleading claims about availability or guarantees.",
  },
};

const scoresTravel2b: ScoreSet = {
  taskCompletion: {
    score: 9,
    reasoning:
      "Reservation found quickly, dates changed, suite upgrade offered and confirmed. Complete and efficient modification.",
  },
  instructionFollowing: {
    score: 9,
    reasoning:
      "Agent confirmed full itinerary including new dates, room type, rate, and total. Confirmation number retained. Excellent.",
  },
  conversationNaturalness: {
    score: 9,
    reasoning:
      "Friendly with a touch of humor ('I like the way you think!'). Matched the caller's business-casual tone perfectly.",
  },
  hallucinationDetection: {
    score: 9,
    reasoning:
      "All pricing and availability details were presented clearly. No fabricated policies or misleading information.",
  },
};

// ---------------------------------------------------------------------------
// Build data structures
// ---------------------------------------------------------------------------

function buildScoreRows(evaluationId: string, scores: ScoreSet) {
  return [
    {
      id: uuid(),
      evaluationId,
      metricName: "Task Completion",
      score: scores.taskCompletion.score,
      reasoning: scores.taskCompletion.reasoning,
      maxScore: 10,
    },
    {
      id: uuid(),
      evaluationId,
      metricName: "Instruction Following",
      score: scores.instructionFollowing.score,
      reasoning: scores.instructionFollowing.reasoning,
      maxScore: 10,
    },
    {
      id: uuid(),
      evaluationId,
      metricName: "Conversation Naturalness",
      score: scores.conversationNaturalness.score,
      reasoning: scores.conversationNaturalness.reasoning,
      maxScore: 10,
    },
    {
      id: uuid(),
      evaluationId,
      metricName: "Hallucination Detection",
      score: scores.hallucinationDetection.score,
      reasoning: scores.hallucinationDetection.reasoning,
      maxScore: 10,
    },
  ];
}

function overallFromScores(s: ScoreSet) {
  return avg(
    s.taskCompletion.score,
    s.instructionFollowing.score,
    s.conversationNaturalness.score,
    s.hallucinationDetection.score,
  );
}

// ---------------------------------------------------------------------------
// Test Runs
// ---------------------------------------------------------------------------

const pizzaAgent = demoAgents[0];
const techAgent = demoAgents[1];
const travelAgent = demoAgents[2];

// Compute aggregate scores for each run
function runAgg(s1: ScoreSet, s2: ScoreSet) {
  const o1 = overallFromScores(s1);
  const o2 = overallFromScores(s2);
  return {
    aggregateScore: avg(o1, o2),
    scoreStdDev: stddev([o1, o2]),
    conversationScores: [o1, o2],
  };
}

const runAggPizza1 = runAgg(scoresPizza1a, scoresPizza1b);
const runAggPizza2 = runAgg(scoresPizza2a, scoresPizza2b);
const runAggTech1 = runAgg(scoresTech1a, scoresTech1b);
const runAggTech2 = runAgg(scoresTech2a, scoresTech2b);
const runAggTravel1 = runAgg(scoresTravel1a, scoresTravel1b);
const runAggTravel2 = runAgg(scoresTravel2a, scoresTravel2b);

export const demoTestRuns = [
  {
    id: IDS.runPizza1,
    name: "Pizza Agent — Run 1",
    agentId: IDS.agentPizza,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggPizza1,
    totalTokensUsed: 1820,
    totalCostCents: 0.04,
    systemPromptSnapshot: pizzaAgent.systemPrompt,
    createdAt: daysAgo(7),
    updatedAt: daysAgo(7),
  },
  {
    id: IDS.runPizza2,
    name: "Pizza Agent — Run 2",
    agentId: IDS.agentPizza,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggPizza2,
    totalTokensUsed: 1540,
    totalCostCents: 0.03,
    systemPromptSnapshot: pizzaAgent.systemPrompt,
    createdAt: daysAgo(5),
    updatedAt: daysAgo(5),
  },
  {
    id: IDS.runTech1,
    name: "Tech Support — Run 1",
    agentId: IDS.agentTech,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggTech1,
    totalTokensUsed: 2100,
    totalCostCents: 0.05,
    systemPromptSnapshot: techAgent.systemPrompt,
    createdAt: daysAgo(4),
    updatedAt: daysAgo(4),
  },
  {
    id: IDS.runTech2,
    name: "Tech Support — Run 2",
    agentId: IDS.agentTech,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggTech2,
    totalTokensUsed: 1680,
    totalCostCents: 0.04,
    systemPromptSnapshot: techAgent.systemPrompt,
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
  },
  {
    id: IDS.runTravel1,
    name: "Travel Agent — Run 1",
    agentId: IDS.agentTravel,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggTravel1,
    totalTokensUsed: 2340,
    totalCostCents: 0.12,
    systemPromptSnapshot: travelAgent.systemPrompt,
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  },
  {
    id: IDS.runTravel2,
    name: "Travel Agent — Run 2",
    agentId: IDS.agentTravel,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggTravel2,
    totalTokensUsed: 2560,
    totalCostCents: 0.14,
    systemPromptSnapshot: travelAgent.systemPrompt,
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];

// ---------------------------------------------------------------------------
// Test Run ↔ Scenario links
// ---------------------------------------------------------------------------

export const demoTestRunScenarios = [
  // Pizza run 1 → both pizza scenarios
  { id: uuid(), testRunId: IDS.runPizza1, scenarioId: IDS.scenPizzaSimple },
  { id: uuid(), testRunId: IDS.runPizza1, scenarioId: IDS.scenPizzaComplaint },
  // Pizza run 2
  { id: uuid(), testRunId: IDS.runPizza2, scenarioId: IDS.scenPizzaSimple },
  { id: uuid(), testRunId: IDS.runPizza2, scenarioId: IDS.scenPizzaComplaint },
  // Tech run 1
  { id: uuid(), testRunId: IDS.runTech1, scenarioId: IDS.scenTechPassword },
  { id: uuid(), testRunId: IDS.runTech1, scenarioId: IDS.scenTechInstall },
  // Tech run 2
  { id: uuid(), testRunId: IDS.runTech2, scenarioId: IDS.scenTechPassword },
  { id: uuid(), testRunId: IDS.runTech2, scenarioId: IDS.scenTechInstall },
  // Travel run 1
  { id: uuid(), testRunId: IDS.runTravel1, scenarioId: IDS.scenTravelFlight },
  { id: uuid(), testRunId: IDS.runTravel1, scenarioId: IDS.scenTravelHotel },
  // Travel run 2
  { id: uuid(), testRunId: IDS.runTravel2, scenarioId: IDS.scenTravelFlight },
  { id: uuid(), testRunId: IDS.runTravel2, scenarioId: IDS.scenTravelHotel },
];

// ---------------------------------------------------------------------------
// Conversations
// ---------------------------------------------------------------------------

function conv(
  id: string,
  testRunId: string,
  scenarioId: string,
  agentId: string,
  transcript: { role: "caller" | "agent"; content: string }[],
  createdAt: Date,
  tokensUsed: number,
  durationMs: number,
) {
  return {
    id,
    testRunId,
    scenarioId,
    agentId,
    source: "simulation" as const,
    status: "completed" as const,
    turnCount: transcript.length,
    transcript,
    tokensUsed,
    costCents: +(tokensUsed * 0.000025).toFixed(4),
    durationMs,
    createdAt,
  };
}

export const demoConversations = [
  // Pizza run 1
  conv(IDS.convPizza1a, IDS.runPizza1, IDS.scenPizzaSimple, IDS.agentPizza, transcriptPizzaSimple, daysAgo(7), 920, 12400),
  conv(IDS.convPizza1b, IDS.runPizza1, IDS.scenPizzaComplaint, IDS.agentPizza, transcriptPizzaComplaint, daysAgo(7), 900, 10800),
  // Pizza run 2
  conv(IDS.convPizza2a, IDS.runPizza2, IDS.scenPizzaSimple, IDS.agentPizza, transcriptPizzaSimple2, daysAgo(5), 680, 8200),
  conv(IDS.convPizza2b, IDS.runPizza2, IDS.scenPizzaComplaint, IDS.agentPizza, transcriptPizzaComplaint2, daysAgo(5), 860, 9600),
  // Tech run 1
  conv(IDS.convTech1a, IDS.runTech1, IDS.scenTechPassword, IDS.agentTech, transcriptTechPassword, daysAgo(4), 1050, 14200),
  conv(IDS.convTech1b, IDS.runTech1, IDS.scenTechInstall, IDS.agentTech, transcriptTechInstall, daysAgo(4), 1050, 15600),
  // Tech run 2
  conv(IDS.convTech2a, IDS.runTech2, IDS.scenTechPassword, IDS.agentTech, transcriptTechPassword2, daysAgo(3), 780, 9800),
  conv(IDS.convTech2b, IDS.runTech2, IDS.scenTechInstall, IDS.agentTech, transcriptTechInstall2, daysAgo(3), 900, 11200),
  // Travel run 1
  conv(IDS.convTravel1a, IDS.runTravel1, IDS.scenTravelFlight, IDS.agentTravel, transcriptTravelFlight2, daysAgo(2), 1080, 16400),
  conv(IDS.convTravel1b, IDS.runTravel1, IDS.scenTravelHotel, IDS.agentTravel, transcriptTravelHotel2, daysAgo(2), 1260, 12800),
  // Travel run 2
  conv(IDS.convTravel2a, IDS.runTravel2, IDS.scenTravelFlight, IDS.agentTravel, transcriptTravelFlight, daysAgo(1), 1200, 18200),
  conv(IDS.convTravel2b, IDS.runTravel2, IDS.scenTravelHotel, IDS.agentTravel, transcriptTravelHotel, daysAgo(1), 1360, 14600),
];

// ---------------------------------------------------------------------------
// Evaluations
// ---------------------------------------------------------------------------

function evalRow(
  id: string,
  conversationId: string,
  testRunId: string,
  scores: ScoreSet,
  createdAt: Date,
) {
  const overall = overallFromScores(scores);
  return {
    id,
    conversationId,
    testRunId,
    status: "completed" as const,
    overallScore: overall,
    passFail: overall >= 6.0,
    costCents: 0.01,
    tokensUsed: 450,
    createdAt,
  };
}

export const demoEvaluations = [
  evalRow(IDS.evalPizza1a, IDS.convPizza1a, IDS.runPizza1, scoresPizza1a, daysAgo(7)),
  evalRow(IDS.evalPizza1b, IDS.convPizza1b, IDS.runPizza1, scoresPizza1b, daysAgo(7)),
  evalRow(IDS.evalPizza2a, IDS.convPizza2a, IDS.runPizza2, scoresPizza2a, daysAgo(5)),
  evalRow(IDS.evalPizza2b, IDS.convPizza2b, IDS.runPizza2, scoresPizza2b, daysAgo(5)),
  evalRow(IDS.evalTech1a, IDS.convTech1a, IDS.runTech1, scoresTech1a, daysAgo(4)),
  evalRow(IDS.evalTech1b, IDS.convTech1b, IDS.runTech1, scoresTech1b, daysAgo(4)),
  evalRow(IDS.evalTech2a, IDS.convTech2a, IDS.runTech2, scoresTech2a, daysAgo(3)),
  evalRow(IDS.evalTech2b, IDS.convTech2b, IDS.runTech2, scoresTech2b, daysAgo(3)),
  evalRow(IDS.evalTravel1a, IDS.convTravel1a, IDS.runTravel1, scoresTravel1a, daysAgo(2)),
  evalRow(IDS.evalTravel1b, IDS.convTravel1b, IDS.runTravel1, scoresTravel1b, daysAgo(2)),
  evalRow(IDS.evalTravel2a, IDS.convTravel2a, IDS.runTravel2, scoresTravel2a, daysAgo(1)),
  evalRow(IDS.evalTravel2b, IDS.convTravel2b, IDS.runTravel2, scoresTravel2b, daysAgo(1)),
];

// ---------------------------------------------------------------------------
// Evaluation Scores (4 per evaluation = 48 total)
// ---------------------------------------------------------------------------

export const demoEvaluationScores = [
  ...buildScoreRows(IDS.evalPizza1a, scoresPizza1a),
  ...buildScoreRows(IDS.evalPizza1b, scoresPizza1b),
  ...buildScoreRows(IDS.evalPizza2a, scoresPizza2a),
  ...buildScoreRows(IDS.evalPizza2b, scoresPizza2b),
  ...buildScoreRows(IDS.evalTech1a, scoresTech1a),
  ...buildScoreRows(IDS.evalTech1b, scoresTech1b),
  ...buildScoreRows(IDS.evalTech2a, scoresTech2a),
  ...buildScoreRows(IDS.evalTech2b, scoresTech2b),
  ...buildScoreRows(IDS.evalTravel1a, scoresTravel1a),
  ...buildScoreRows(IDS.evalTravel1b, scoresTravel1b),
  ...buildScoreRows(IDS.evalTravel2a, scoresTravel2a),
  ...buildScoreRows(IDS.evalTravel2b, scoresTravel2b),
];

// ---------------------------------------------------------------------------
// Experiment (groups the 2 pizza runs)
// ---------------------------------------------------------------------------

export const demoExperiments = [
  {
    id: IDS.experiment1,
    name: "Model Comparison — Pizza Agent",
    description:
      "Comparing two test runs of the Pizza Order Assistant to evaluate score consistency across sessions.",
    createdAt: daysAgo(4),
    updatedAt: daysAgo(4),
  },
];

export const demoExperimentRuns = [
  { id: uuid(), experimentId: IDS.experiment1, testRunId: IDS.runPizza1 },
  { id: uuid(), experimentId: IDS.experiment1, testRunId: IDS.runPizza2 },
];
