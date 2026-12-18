import assert from 'node:assert/strict'
import {extractOpportunityFields} from '../src/lib/pdf-opportunity.ts'

const prose=`Gmail
From: Placement Cell <placements@snuchennai.edu.in>
To: student@snuchennai.edu.in
Sent: 2026-12-19 09:30
Subject: Fwd: Invitation to participate in the Build India Hackathon 2027

Dear Students,
We are delighted to share the Build India Hackathon 2027, organized by Indian Institute of Technology Madras.
Build solutions for sustainable transport and smarter cities.
Students from all years may participate in teams of two to four.

Registration deadline: 14 February 2027 at 5:30 PM IST
Submission deadline: 20 February 2027 at 11:00 PM IST
Prize pool: INR 2 lakh
Venue: IIT Madras, Chennai
The final round will be held in person.
Register here: https://example.org/hackathon/register

Regards,
Placement Officer
Mobile: 9999999999
This email is confidential.`
let r=extractOpportunityFields(prose,['https://example.org/','https://instagram.com/test'])
assert.equal(r.fields.title,'Build India Hackathon 2027')
assert.equal(r.fields.organizer,'Indian Institute of Technology Madras')
assert.match(r.fields.summary,/Build solutions for sustainable transport/)
assert.match(r.fields.summary,/teams of two to four/)
assert.match(r.fields.summary,/Submission deadline: 20 February 2027/)
assert.doesNotMatch(r.fields.summary,/Placement Officer|9999999999|student@|From:|confidential/)
assert.equal(r.fields.deadline,'2027-02-14T17:30')
assert.equal(r.fields.source_url,'https://example.org/hackathon/register')
assert.equal(r.fields.mode,'In person')
assert.equal(r.fields.prize_amount,'200000')

const wrapped=`Subject: Research Challenge 2027
Dear Students,
National Innovation Foundation is hosting the Research Challenge 2027.
Develop a research prototype and submit a two-page proposal.
Organizer:
National Innovation Foundation
Registration deadline:
March 15, 2027 at 9 AM IST
Description:
An interdisciplinary challenge for student teams.
Round 1: Concept proposal
Round 2: Working prototype
Best regards,
Outreach Team`
r=extractOpportunityFields(wrapped)
assert.equal(r.fields.organizer,'National Innovation Foundation')
assert.equal(r.fields.deadline,'2027-03-15T09:00')
assert.match(r.fields.summary,/interdisciplinary challenge/)
assert.match(r.fields.summary,/Round 2: Working prototype/)

r=extractOpportunityFields('Subject: Code Sprint\nAcme Labs is organizing Code Sprint for university students.\nApply by 15 January 2027 at 12 AM IST.\nRegister online to attend the offline event.')
assert.equal(r.fields.organizer,'Acme Labs')
assert.equal(r.fields.deadline,'2027-01-15T00:00')
assert.equal(r.fields.mode,'In person')

r=extractOpportunityFields('Subject: Fwd: Innovation Challenge\nRegards,\nPlacement Cell\n---------- Forwarded message ---------\nFrom: Outreach <hello@example.com>\nSubject: Innovation Challenge\nThe competition is hosted by Global Research Foundation.\nStudents should submit their prototype and pitch deck.\nRegistration closes 2027-04-16 at 12 PM IST.')
assert.equal(r.fields.organizer,'Global Research Foundation')
assert.match(r.fields.summary,/prototype and pitch deck/)
assert.equal(r.fields.deadline,'2027-04-16T12:00')

assert.equal(extractOpportunityFields('Subject: Online Hackathon\nOrganized by Example University\nBuild a useful product.').fields.organizer,'Example University')
assert.equal(extractOpportunityFields('Subject: Test\nRegistration deadline: 2027-02-14 at 5 PM UTC').fields.deadline,'')
assert.equal(extractOpportunityFields('Subject: Test\nRegistration deadline: 03/04/2027').fields.deadline,'')
assert.equal(extractOpportunityFields('Subject: Test\nRegistration deadline: 31/02/2027').fields.deadline,'')
assert.equal(extractOpportunityFields('Subject: Test\nRegistration deadline: 2027-04-15 at 12:01 AM IST').fields.deadline,'2027-04-15T00:01')
assert.equal(extractOpportunityFields('Subject: Test\nPlease register by 15 April 2027.').fields.deadline,'2027-04-15T23:59')
assert.equal(extractOpportunityFields('Subject: Test\nRegister: https://example.org/register',['https://safe.safelinks.protection.outlook.com/?url=https%3A%2F%2Fexample.org%2Fregister']).fields.source_url,'https://example.org/register')
assert.equal(extractOpportunityFields('Subject: Startup Challenge\nThis competition is organized by Acme Pvt. Ltd. for students.').fields.organizer,'Acme Pvt Ltd')
assert.match(extractOpportunityFields('Subject: Test\nSubmit an original prototype.\nContact our event team at help@example.org for queries.').fields.summary,/help@example.org/)
assert.equal(extractOpportunityFields('Subject: Test\nRegistration deadline: 2027-04-15\nEvent date: 2027-05-01 at 5 PM IST').fields.deadline,'2027-04-15T23:59')
console.log('PASS: placement-email prose, full descriptions, organizers, forwarded threads, split labels, registration dates/times, link ranking and safe-link unwrapping')
