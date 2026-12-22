/**
 * Agon's agreement templates (Paulo 2026-12-04): simple words, real depth. One list feeds the /agonagreements pages.
 *
 * DRAFT v0.2, written for planning and discussion and waiting for a lawyer's review. Not legal advice.
 * It follows Paulo's approved money rules (Homebase decisions/dec-agon-money-core.md, staging/delphi/AGON-MONEY.md):
 * if you worked you get paid; money put into an event leaves only by the payout order; whoever holds the money carries
 * the loss; no promised upside; crew who drop out are not paid, no-shows are not paid, the steward records attendance;
 * the owner cancelling means nothing more than 72 hours before and half pay inside 72 hours.
 * Text in [square brackets] is a blank for the people signing to fill in.
 */
import { createHash } from "node:crypto";

export const AGREEMENTS_VERSION = "0.2";

export type Clause = { h: string; p: string };
export type Agreement = {
  slug: string;
  title: string;
  /** One line for the library card. */
  line: string;
  who: string;
  use: string;
  short: string[];
  fill: string[];
  clauses: Clause[];
  /** A table to print and fill by hand (call sheet). */
  table?: { columns: string[]; rows: number };
  /** Shows the event-size checklist (Rules page, "scale") under the clauses. */
  scale?: boolean;
  sign: string[];
};

const AGON_ROLE: Clause = {
  h: "Agon's role",
  p: "Agon introduced the people on this event and offers these templates. Agon is not a party to this agreement, is not an employer, agency or insurer, and does not guarantee that anyone will perform or pay. Agon holds no money for this agreement unless a separate Agon Night agreement says so.",
};

const DISPUTES: Clause = {
  h: "If we disagree",
  p: "Talk first, on the day, with the steward or call lead. Then write down what happened (an incident report within 48 hours) and give each person the chance to add their account. If we still cannot settle, we try mediation with [mediator or service] before going to court. The law of [state] applies, and the courts of [county, state] decide anything we cannot settle.",
};

export const AGREEMENTS: Agreement[] = [
  {
    slug: "event-owner",
    title: "Event Owner Agreement",
    line: "The promise of whoever holds the event's budget: the crew get paid, whatever happens.",
    who: "The owner of an event (a client, a promoter or a backer who holds the budget), to everyone who works on it.",
    use: "Before any crew are booked or any money is set aside.",
    short: [
      "You are responsible for this event. The crew get paid whatever happens, and any loss is yours.",
      "Money put into the event stays for the event. It cannot be pulled out and run.",
      "If plans change, you follow the cancellation terms in writing.",
    ],
    fill: ["Owner's name", "Event name", "Date or dates", "Venue", "Staff budget", "Payment service", "Agon's fee", "Steward's name"],
    clauses: [
      { h: "The event", p: "[Owner's name] (the Owner) is producing [event name] on [date or dates] at [venue] (the Event)." },
      {
        h: "The Owner is responsible",
        p: "The Owner is responsible for the Event. The crew get paid whatever happens, and any loss is the Owner's. The Owner writes this sentence by hand or types it here: “I am responsible for this event. The crew get paid whatever happens, and any loss is mine.” [Owner writes it here]",
      },
      {
        h: "The staff budget comes first",
        p: "Before the Event goes live or tickets open, the Owner sets aside the full staff budget: every crew member's agreed pay, an overtime buffer of [10]%, and payment fees. The staff budget is [amount]. Before confirming any crew, the Owner shows them or the steward that this money is set aside, by a deposit already paid or proof of funds with the account numbers covered.",
      },
      {
        h: "Money stays for the Event",
        p: "Money put into the Event is used only for the Event, in this order: crew; venue and fixed costs; fees; any backers' money back; any share agreed in writing; a reserve. Nobody takes it out any other way.",
      },
      {
        h: "Paying on time",
        p: "The Owner pays each crew member directly, through [payment service], and not through Agon. The Owner pays the agreed pay within [3] days after the Event ends, unless an incident note about that person is still open. Overtime is paid only when it was approved at the time.",
      },
      {
        h: "Tax forms",
        p: "The Owner decides how each person is engaged, employee or independent contractor, and is responsible for getting it right. The Owner collects the tax forms the law requires, outside Agon, and files them.",
      },
      {
        h: "Agon's platform fee",
        p: "If the Event was put together through Agon, the Owner pays Agon's platform fee as one line in the budget: 5% of the first $10,000 of the Event's budget and 2.5% of the rest, counted before the fee. For this Event that is [fee amount]. Music Mecca Records LLC invoices it, and it is due 7 days before the Event. It is never taken from anyone's pay.",
      },
      {
        h: "If the money is short",
        p: "If the money runs short, the Owner pays the shortfall before anything is shared. Any backer's money back, and any share, come after crew and costs.",
      },
      {
        h: "If the Owner cancels",
        p: "If the Owner cancels more than 72 hours before the Event, crew are owed nothing more. If the Owner cancels inside 72 hours, crew are owed half their agreed pay. People who did work before the Event (promotion, design, planning) are paid for what they delivered. Anything left goes back to whoever put it in.",
      },
      {
        h: "If crew cannot come",
        p: "A crew member who drops out before the Event is not paid for it, and the Owner books a replacement. A no-show is not paid.",
      },
      {
        h: "The steward",
        p: "The Owner names a steward, [steward's name], who records who shows up. The Owner will not change that record without giving the person a chance to reply.",
      },
      {
        h: "Safety",
        p: "The Owner provides a safe place to work, follows the Rules of Agon and the law, and accepts that anyone may stop work they believe is unsafe.",
      },
      {
        h: "Permits and insurance",
        p: "The Owner holds the licences, permits and insurance that the venue, the law and the size of the Event require (see the checklist for the Event's size), and will show them when asked.",
      },
      {
        h: "Backers",
        p: "The Owner does not promise any backer a return. The Owner tells each backer plainly that the Event can lose money and that backers carry their own gain or loss. Any share for backers is written in a separate agreement, read by a lawyer, before money moves.",
      },
      {
        h: "Records",
        p: "The Owner keeps a record of the money in and out, and shares it with the people who are owed money or who put money in.",
      },
      DISPUTES,
      AGON_ROLE,
    ],
    scale: true,
    sign: ["Owner", "Steward (has read and accepts the role)"],
  },
  {
    slug: "event-services",
    title: "Event Services Agreement",
    line: "A client and a production or staffing company: the crew, the calls, the rates and what happens if plans change.",
    who: "A client, and the production, staffing or AV company that will supply the crew and run the work.",
    use: "When a client hires a company to staff or produce an event: a conference, a corporate show, a concert, a festival.",
    short: [
      "The company supplies the crew and runs the work. The client pays and gives access.",
      "Calls, minimum hours, overtime, rates and cancellation are written down before anyone is booked.",
      "A steward checks the crew in and out and is the client's contact on site.",
    ],
    fill: ["Client's name", "Company's name", "Event name", "Date or dates", "Venue", "Crew plan (Schedule A)", "Total or rates", "Steward's name"],
    clauses: [
      { h: "Parties and event", p: "[Client's name] (the Client) hires [company's name] (the Company) for [event name] on [date or dates] at [venue] (the Event)." },
      {
        h: "What the Company will do",
        p: "The Company will supply the crew and services listed in Schedule A (the crew plan) and carry them out with care and skill.",
      },
      {
        h: "Calls and hours",
        p: "Each call in Schedule A lists the role, the number of people, the call time, the end time and the rate. Work starts at the call time. Each call is paid for at least [minimum hours] hours. Time past the scheduled end is overtime at [overtime rate], and only when the Client or the steward approves it at the time.",
      },
      {
        h: "Meals and breaks",
        p: "Meal breaks and rest periods follow [the venue's rules / the union agreement, if any / the law]. Schedule A says when they happen.",
      },
      {
        h: "Rates and payment",
        p: "The Client pays [total or rates]. A deposit of [percent]% is due on [date]. The balance is due [number] days after the Event. Payment goes directly between the Client and the Company, unless the parties agree in writing to run the Event as an Agon Night, in which case that agreement applies.",
      },
      {
        h: "The right people",
        p: "The Company will send people who are qualified for the role and hold the certifications named in Schedule A. The Company may swap a person for an equally qualified one and will tell the Client.",
      },
      {
        h: "The steward and the record",
        p: "The Company names a steward or call lead, [steward's name]. The steward checks the crew in and out, keeps the attendance record, and is the Client's contact on site. The Client may ask to see the record.",
      },
      {
        h: "Safety and stopping work",
        p: "Anyone may stop work they believe is unsafe. The steward decides how to carry on. The Client will not ask anyone to work in conditions the Company reasonably believes are unsafe.",
      },
      {
        h: "Venue and labor rules",
        p: "Before the Company confirms, the Client tells the Company about the venue's rules, any required or exclusive vendors, load-in limits, credentials, and any labor rules, including union requirements. The Client confirms them here: [venue and labor rules].",
      },
      {
        h: "Changes",
        p: "Changes to the crew, the calls or the times are made in writing (a message is enough) and priced at the same rates.",
      },
      {
        h: "If the Client cancels or cuts a call",
        p: "More than [72] hours before the call: no charge. Inside [72] hours: [50]% of the agreed pay for that call. After the call has started: the full minimum. Work already delivered is paid for.",
      },
      {
        h: "If the Company cannot supply a call",
        p: "The Company tells the Client at once, helps find a replacement, and does not charge for a call it cannot supply.",
      },
      {
        h: "Insurance",
        p: "Each party carries the insurance the venue and the law require. Before the first call the Company gives the Client a certificate of insurance, naming the Client and the venue as additional insured if they ask.",
      },
      {
        h: "The Company's people",
        p: "The Company is responsible for the people it supplies: their pay, taxes, insurance and conduct. The Company says here how they are engaged: [employees / independent contractors]. How a person must be treated depends on the law and the facts, and the Company is responsible for getting it right. The people supplied are not the Client's employees.",
      },
      {
        h: "Privacy and credit",
        p: "Each party keeps the other's non-public information private. The Client owns photos and recordings of the Event, and the crew may appear in them. The Company may list the Event in its credits unless the Client asks it not to.",
      },
      {
        h: "Responsibility",
        p: "Each party is responsible for its own people and property. Neither is responsible for events beyond reasonable control, such as weather, power failure or a government order. Nothing here limits responsibility that the law does not allow to be limited.",
      },
      DISPUTES,
      AGON_ROLE,
    ],
    scale: true,
    sign: ["Client", "Company", "Steward (has read and accepts the role)"],
  },
  {
    slug: "crew-call",
    title: "Crew Call Agreement",
    line: "One page between the person who hires and the person who works: the job, the pay, and what happens if either side cancels.",
    who: "A crew member, and the company or owner who is booking them.",
    use: "For every booking, before the call, even a single shift.",
    short: [
      "The job, the call time, the pay and who is in charge are written down before you say yes.",
      "If you drop out or do not show, you are not paid for that call. If the owner cancels, you are paid by the rule below.",
      "Anyone may stop work they believe is unsafe. The steward keeps the record, and you can see it and answer it.",
    ],
    fill: ["Crew member's name", "Hiring party's name", "Event name", "Date", "Role", "Call time and end time", "Location", "Rate and minimum hours", "Steward's name"],
    clauses: [
      {
        h: "The job",
        p: "[Crew member's name] (you) will work as [role] for [hiring party's name] (the Hiring Party) at [event name], at [location], on [date], from [call time] to [end time].",
      },
      {
        h: "Pay",
        p: "You are paid [rate] for the scheduled hours, with a minimum of [minimum hours] hours. Overtime is paid only when the steward or the Hiring Party approves it at the time, at [overtime rate]. The Hiring Party pays you directly, by [method], within [number] days after the event. Agon does not pay you and takes nothing from your pay.",
      },
      {
        h: "How you are engaged",
        p: "The Hiring Party says here how you are engaged: [employee paid through payroll / independent contractor who sends an invoice]. Which one applies depends on the law and the facts, and the Hiring Party is responsible for getting it right. If you are unsure, ask for advice before you sign. Never send a social security number, tax form or bank details through Agon.",
      },
      {
        h: "Your skills and certifications",
        p: "You confirm that you hold the certifications and skills you listed and will show them when asked. You will not do work that needs a certification you do not hold.",
      },
      {
        h: "Showing up",
        p: "Be there at call time, ready to work. Tell the steward as early as you can if you will be late. A no-show is not paid.",
      },
      {
        h: "If you must cancel",
        p: "If you drop out before the event, you are not paid for it, and the Hiring Party books a replacement. Please give as much notice as you can.",
      },
      {
        h: "If the Hiring Party cancels",
        p: "More than 72 hours before the call: nothing more is owed. Inside 72 hours: half the agreed pay. Work you already delivered before the event is paid for.",
      },
      {
        h: "The steward and your record",
        p: "[Steward's name] records who arrives and who leaves. You can see your record, and you can answer it within 48 hours.",
      },
      {
        h: "Safety",
        p: "You may stop work you believe is unsafe, and you tell the steward at once. Follow safety instructions. Do not work impaired. Tell the steward about any injury or near miss.",
      },
      {
        h: "Conduct",
        p: "Treat everyone with respect. No harassment, discrimination or threats. Follow the Rules of Agon and the venue's rules.",
      },
      {
        h: "Your gear",
        p: "Your tools and gear are yours and are your responsibility, unless the Hiring Party agrees in writing to cover loss or damage.",
      },
      {
        h: "Privacy and recording",
        p: "Keep private information about the event, the client and other people private. You may appear in photos and recordings of the event.",
      },
      DISPUTES,
      AGON_ROLE,
    ],
    sign: ["Crew member", "Hiring Party", "Steward (has read and accepts the role)"],
  },
  {
    slug: "venue-use",
    title: "Venue Use Agreement",
    line: "A venue and the people using it: dates, limits, who provides what, and who pays for what.",
    who: "A venue, and the client, producer or owner who will use it.",
    use: "When a space is held or booked, from a corner bar to a convention center or a festival field.",
    short: [
      "The dates, the areas, the load-in and load-out windows, and the limits are written down.",
      "The venue says up front which vendors, labor or services are required or exclusive.",
      "Insurance, damage, cancellation and safety are agreed before the day.",
    ],
    fill: ["Venue's name", "User's name", "Event name", "Dates and load-in / load-out times", "Areas", "Capacity", "Fees and deposit"],
    clauses: [
      {
        h: "Space and dates",
        p: "[Venue's name] (the Venue) lets [user's name] (the User) use [areas] for [event name]. Load-in is [load-in time], the event is [event times], and load-out is by [load-out time], on [dates].",
      },
      {
        h: "Fees and deposit",
        p: "The User pays [fees]. A deposit of [deposit] is due on [date] and the balance on [date]. Payment goes directly between the Venue and the User, unless they agree in writing to use an Agon Night, in which case that agreement applies.",
      },
      {
        h: "Capacity and safety",
        p: "The room's occupancy limit is [capacity] people. The User respects it, keeps exits and aisles clear, and follows the Venue's safety rules and the fire and building rules.",
      },
      {
        h: "House rules",
        p: "The Venue lists its rules in writing: noise and curfew, rigging points and loads, power available, loading dock and freight elevator times, decorations, smoking. They are: [house rules]. The User tells its crew and vendors.",
      },
      {
        h: "Required and exclusive services",
        p: "The Venue says which services are required or exclusive (AV, rigging, power, labor, security, catering, alcohol service) and any fees or union rules that go with them: [required and exclusive services]. The User uses them, or gets the Venue's permission in writing before bringing its own.",
      },
      {
        h: "Licences and permits",
        p: "The parties say who holds each licence or permit (alcohol, fire, noise, public performance of music): [who holds what]. The party that holds it keeps it valid for the event.",
      },
      {
        h: "Insurance",
        p: "The User carries general liability insurance of [amount] and gives the Venue a certificate naming the Venue as additional insured if the Venue asks. Vendors on site carry their own insurance.",
      },
      {
        h: "Damage and cleaning",
        p: "The User pays for damage caused by the event, its crew and its guests beyond normal wear. The Venue shows the damage with photos within [48] hours and may use the deposit. The room is left [clean state].",
      },
      {
        h: "Security, incidents and age rules",
        p: "[Who provides security]. Alcohol is served only by people who hold the permit the law requires, to people old enough, who are not intoxicated. The Venue's manager and the event's steward share contact numbers, and write an incident report within 48 hours of anything that matters.",
      },
      {
        h: "Holds and cancellation",
        p: "The Venue holds the dates until [date]. If the User cancels more than [number] days before, [refund]. Inside that time, [refund]. If the Venue must cancel, it refunds everything and helps find another room.",
      },
      {
        h: "Events beyond control",
        p: "Neither party is responsible for events beyond reasonable control, such as severe weather, a power failure or a government order. The parties agree in good faith on a new date or a fair refund.",
      },
      {
        h: "Responsibility",
        p: "Each party is responsible for its own people and property. Nothing here limits responsibility that the law does not allow to be limited.",
      },
      DISPUTES,
      AGON_ROLE,
    ],
    scale: true,
    sign: ["Venue", "User"],
  },
  {
    slug: "backer-introduction",
    title: "Backer Introduction Letter",
    line: "An introduction, not an offer. It says what a backer wants to see happen, and what a backer should understand first.",
    who: "A backer (named, under an alias, a philanthropist or anonymous), and the owner of the event they want to help.",
    use: "At the first conversation, before any money is discussed.",
    short: [
      "This is an introduction. It is not an offer, not a contract to invest, and not a promise of any return. No money moves by signing it.",
      "An event can earn money, break even or lose money. You may get back less than you put in, or nothing. You carry your own gain or loss.",
      "If a share, a repayment or a perk is ever offered, it is written in a separate agreement first, and you should have your own lawyer read it.",
    ],
    fill: ["Backer's name or alias", "How you appear", "The vision", "Event owner's name", "Date"],
    clauses: [
      {
        h: "An introduction only",
        p: "This letter introduces [backer's name or alias] (the Backer) to [event owner's name] (the Owner). It is not an offer to sell anything, not a contract to invest, and not a promise of any return. No money is paid or committed by signing it.",
      },
      { h: "The vision", p: "The Backer would like to see this happen: [the vision]." },
      {
        h: "How the Backer appears",
        p: "The Backer appears as [named / under an alias / as a philanthropist / anonymous]. If anonymous, Agon shows only “Anonymous backer”, and the Backer's name, email and phone stay private, shared only with the Owner if the Backer agrees, or where the law requires.",
      },
      {
        h: "What the Backer should understand",
        p: "An event can earn money, break even or lose money. A backer may get back less than they put in, or nothing at all. The Backer carries their own gain or loss. Nobody can honestly promise otherwise.",
      },
      {
        h: "No promised share",
        p: "No share of any profit is promised or implied. If a share, a repayment or a perk is ever offered, it will be written in a separate agreement before any money moves, and the Backer should have it read by their own lawyer or adviser.",
      },
      {
        h: "A gift is a gift",
        p: "If the Backer wants to give money as a gift or a sponsorship with no return, that is written in a separate letter, and nothing is promised in exchange except what that letter says. Agon cannot give tax or legal advice. Ask your own adviser.",
      },
      {
        h: "If money is ever put in through Agon",
        p: "If an event runs as an Agon Night, its rules apply, including: the staff are paid first, funding above $1,000 is made by bank transfer, and the ledger is open to the Backer.",
      },
      {
        h: "No control unless written",
        p: "The Backer does not run the event or direct the crew unless a written agreement says so.",
      },
      {
        h: "Changing your mind",
        p: "Until money is paid under a separate written agreement, either side can end this introduction at any time by telling the other.",
      },
      {
        h: "Honesty",
        p: "The Owner will tell the Backer the truth about the budget, the risks and any change that matters. The Backer will tell the truth about who they are.",
      },
      AGON_ROLE,
    ],
    sign: ["Backer", "Event owner (has read it)"],
  },
  {
    slug: "steward-charter",
    title: "Steward's Charter",
    line: "The person who makes sure the crew show up and do the job, and keeps the record everyone can trust.",
    who: "The event's steward (also called the call lead), and the owner who appoints them.",
    use: "For any event with a crew, before the first call.",
    short: [
      "The steward checks people in and out, and keeps an honest record.",
      "The steward may stop unsafe work. The steward does not hire, fire, change pay or hold money.",
      "Everyone can see what was recorded about them and answer it within 48 hours.",
    ],
    fill: ["Steward's name", "Owner's name", "Event name", "Date or dates"],
    clauses: [
      { h: "Appointment", p: "[Owner's name] (the Owner) appoints [steward's name] (the Steward) for [event name] on [date or dates]. The Steward reports to the Owner." },
      {
        h: "Before the event",
        p: "Confirm each person's call and role. Check the certifications named for each role. Confirm contact numbers and the plan for arrival (parking, credentials, where to check in).",
      },
      {
        h: "Check-in and check-out",
        p: "Record each person's arrival and departure in the Call Sheet and Check-in Log. A person who is not there [15] minutes after call is marked late. A person who is still not there [60] minutes after call, after the Steward has tried to reach them, may be marked a no-show.",
      },
      {
        h: "During the event",
        p: "Walk the work. Tell the Owner early about problems: missing crew, safety issues, overruns. Approve overtime only when it is needed, and write it down at the time.",
      },
      {
        h: "Safety authority",
        p: "The Steward may stop work, or send home a person who is unsafe, impaired or refuses reasonable safety instructions, and tells the Owner at once.",
      },
      {
        h: "Fairness",
        p: "Record facts, not opinions. Tell the person what was recorded about them. Give them the chance to answer within 48 hours. Treat everyone alike.",
      },
      {
        h: "Incidents",
        p: "For any injury, near miss, conflict or damage, write an Incident Report within 48 hours. Keep each person's account separate and accurate.",
      },
      {
        h: "After the event",
        p: "Hand the check-in log and the incident reports to the Owner, and to Agon if the event runs as an Agon Night. The record decides who is paid for attendance.",
      },
      {
        h: "Limits",
        p: "The Steward does not hire or fire, does not change pay, does not hold money and does not punish. The Steward reports. The Owner decides.",
      },
      {
        h: "No conflicts",
        p: "The Steward never records something untrue for anyone's benefit. If a relative or a partner is on the crew, the Steward says so, and someone else records that person.",
      },
      { h: "Privacy", p: "Keep what you learn about people private, and share it only with the people who need it to run the event." },
    ],
    sign: ["Steward", "Owner"],
  },
  {
    slug: "call-sheet",
    title: "Call Sheet and Check-in Log",
    line: "The steward's page: who is called, who arrived, who left, and anything that matters.",
    who: "The steward, for every call.",
    use: "Print it, or copy it into a sheet. Fill it in as people arrive.",
    short: [
      "One line per person: role, call time, arrived, left, late or no-show.",
      "Write down emergency contacts before the doors open.",
      "Each person may see their line and answer it within 48 hours.",
    ],
    fill: ["Event", "Date", "Venue", "Owner", "Steward", "Venue manager's number", "Security lead's number", "Medical contact's number"],
    clauses: [
      { h: "Header", p: "Event: [event]. Date: [date]. Venue: [venue]. Owner: [owner]. Steward: [steward]." },
      { h: "Emergency contacts", p: "Venue manager: [number]. Security lead: [number]. Medical contact: [number]. In an emergency, call the local emergency number first." },
      { h: "How to fill it in", p: "Write the real time people arrive and leave. Mark late, no-show or excused. Add a note for anything the owner should know, such as overtime that was approved or a safety stop. Never change a line without telling the person." },
    ],
    table: { columns: ["Name", "Role", "Call", "Arrived", "Left", "Late / no-show", "Notes", "Initials"], rows: 14 },
    sign: ["Steward"],
  },
  {
    slug: "incident-report",
    title: "Incident Report",
    line: "What happened, who was there, what was done. Written within 48 hours, with every person's account.",
    who: "Whoever saw or was part of the incident, with the steward.",
    use: "After any injury, near miss, conflict, damage or no-show that matters.",
    short: [
      "Facts first: what, when, where, who.",
      "Each person involved can add their own account within 48 hours.",
      "The report is kept with the event record.",
    ],
    fill: ["Event", "Date and time", "Location", "People involved", "Witnesses", "Reported by"],
    clauses: [
      { h: "Event and place", p: "Event: [event]. Date and time: [date and time]. Location: [location]." },
      { h: "What happened", p: "Write only what you saw and heard, in order. [what happened]" },
      { h: "People involved and witnesses", p: "People involved: [people involved]. Witnesses: [witnesses]." },
      { h: "Injuries and medical help", p: "Was anyone hurt? Who helped, and when? [injuries and help]" },
      { h: "What was done", p: "Stops, repairs, people sent home, calls made. [what was done]" },
      { h: "What should change", p: "What would stop this happening again? [what should change]" },
      { h: "Each person's account", p: "Each person involved may add their own account below within 48 hours. Their account is kept as they wrote it. [accounts]" },
      { h: "Reported and reviewed", p: "Reported by [name] on [date]. Reviewed by [name] on [date]." },
    ],
    sign: ["Reported by", "Reviewed by"],
  },
  {
    slug: "mutual-nda",
    title: "Mutual Confidentiality Agreement",
    line: "One page so a client and a company can share plans and details safely.",
    who: "Two parties who will share non-public information, for example a client and a production company.",
    use: "Before sharing a run of show, a guest list, a product launch or a budget.",
    short: [
      "Each side keeps the other's private information private, and uses it only for the event.",
      "Information that is already public, or that the person already had, is not covered.",
      "It lasts for the time you choose, then ends.",
    ],
    fill: ["First party", "Second party", "Purpose", "How long (years)"],
    clauses: [
      { h: "Parties and purpose", p: "[First party] and [second party] will share information to [purpose] (the Purpose)." },
      { h: "What is confidential", p: "Confidential information is anything one party shares with the other, in any form, that is not public and that a reasonable person would see as private, such as plans, budgets, guest lists, designs, contracts and contact details." },
      { h: "What each party does", p: "Each party keeps the other's confidential information private, uses it only for the Purpose, and shares it only with people who need it for the Purpose and who agree to keep it private." },
      { h: "What is not covered", p: "Information that is already public, that the receiving party already had, that it learned from someone else without a duty to keep it private, or that it worked out on its own." },
      { h: "If the law requires disclosure", p: "If the law or a court requires a party to share confidential information, it tells the other party first if it can, and shares only what is required." },
      { h: "Returning information", p: "When the other party asks, or when the Purpose ends, each party returns or deletes the other's confidential information, except what the law requires it to keep." },
      { h: "No other rights", p: "Sharing information gives the other party no ownership of it and no licence to use it for anything else." },
      { h: "How long", p: "This agreement lasts for [number of years] years from the date below." },
      { h: "Disagreements", p: "The law of [state] applies. The parties first try to settle a disagreement by talking, then by mediation, before going to court." },
      AGON_ROLE,
    ],
    sign: ["First party", "Second party"],
  },
  {
    slug: "endeavor-charter",
    title: "Endeavor Charter",
    line: "The founding paper of a large endeavor: purpose, leadership, safety, money and how it ends.",
    who: "The founding parties of a festival-size event or larger: owners, producers, venues, partners and funders.",
    use: "Before anything is booked for an event of several days, stages or venues, or of more than a few thousand people. Have counsel read it.",
    short: [
      "It says what the endeavor is for, who leads it, and who decides what.",
      "Safety can be decided by the safety lead alone, and that overrides every other decision.",
      "It sets how money is handled, how workers are treated and what happens if the endeavor ends early.",
    ],
    fill: ["Endeavor's name", "Purpose", "Dates and places", "Founding parties", "Leader", "Safety lead"],
    clauses: [
      { h: "Purpose", p: "[Endeavor's name] (the Endeavor) exists to [purpose]. It takes place on [dates and places]." },
      { h: "Founding parties and roles", p: "The founding parties are [founding parties]. Their roles are: owner [name]; producers [names]; venues [names]; partners [names]; funders [names]; steward team [names]." },
      { h: "Rules", p: "The Rules of Agon apply to everyone on the Endeavor, together with the local law and the rules of any governing body: [governing rules]." },
      { h: "Who decides", p: "[Leader] leads. The safety lead, [safety lead], may make any decision needed for safety on their own, and it overrides every other decision. Money decisions need [number] named people. Changing this charter needs all the founding parties." },
      { h: "Safety and emergency plan", p: "A written plan covers medical care, communications, weather, crowds, transport and evacuation, and is shared with the local authorities where required. It is reviewed by [reviewer] before tickets go on sale." },
      { h: "Permits and insurance", p: "The Endeavor holds the permits and insurance that the sites, the authorities and the law require. The parties list them here: [permits and insurance]." },
      { h: "Fair work", p: "Everyone who works is treated fairly: written terms, pay on time, rest, safe conditions and no discrimination. Where a union or a law applies, it is followed." },
      { h: "Money", p: "A budget is written before anything is booked. The staff budget is paid in and locked first. Money leaves only in the payout order: crew; venues and fixed costs; fees; any funders' money back; any share agreed in writing; a reserve. Funding above $1,000 is made by bank transfer. No return is promised to any funder, and each funder carries their own gain or loss. A ledger is open to the funders and the crew leads, and is checked by [auditor]." },
      { h: "Openness", p: "A short public summary says what the Endeavor is, who runs it and how to report a concern." },
      { h: "Rights", p: "The parties say who owns the name, the designs, the recordings and the data, and how sponsors are shown: [rights]." },
      DISPUTES,
      { h: "Ending early", p: "If the Endeavor is cancelled, postponed or ends early, the crew are paid by the cancellation rule they signed, funders are repaid from what is left in the payout order, and the records are kept for [number] years." },
      { h: "Counsel", p: "Counsel for the Endeavor has read this charter and the agreements that go with it: [counsel's name], on [date]. Nothing is booked before that." },
      { h: "Agon's role", p: "Agon's role in the Endeavor is [introductions only / coordinating partner under a separate written agreement]. Agon is not responsible for anything the Endeavor, its parties or its workers do or fail to do." },
    ],
    scale: true,
    sign: ["Leader", "Safety lead", "Each founding party"],
  },
];

export function bySlug(slug: string): Agreement | undefined {
  return AGREEMENTS.find((a) => a.slug === slug);
}

/** The text of an agreement as plain text: what "Copy as text" copies, and what the fingerprint covers. */
export function toPlainText(a: Agreement): string {
  const lines: string[] = [
    `${a.title} (Agon template v${AGREEMENTS_VERSION}, a draft for planning and discussion; not legal advice)`,
    "",
    `Who: ${a.who}`,
    `Use it: ${a.use}`,
    "",
    "In short:",
    ...a.short.map((s) => `- ${s}`),
    "",
  ];
  a.clauses.forEach((c, i) => lines.push(`${i + 1}. ${c.h}. ${c.p}`, ""));
  if (a.table) {
    lines.push(a.table.columns.join(" | "));
    for (let i = 0; i < Math.min(a.table.rows, 3); i++) lines.push(a.table.columns.map(() => "____").join(" | "));
    lines.push("");
  }
  lines.push("Signed:", ...a.sign.map((s) => `${s}: ______________________  Name: ______________  Date: ________`));
  return lines.join("\n");
}

/** A short SHA-256 of the template text, so a signed copy can say which version it was. */
export function fingerprint(a: Agreement): string {
  return createHash("sha256").update(toPlainText(a)).digest("hex").slice(0, 12);
}
