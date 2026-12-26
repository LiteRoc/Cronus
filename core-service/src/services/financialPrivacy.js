// Use the same non-global pattern in Mongo filters and JSON projections.
// Withhold the entire matching narrative, including adjacent identifiers.
const privateText = /[$£€¥]|\b(?:USD|dollars?|invoic\w*|payments?|paid|payable|reimburs\w*|refund\w*|credits?|billing|billed|charges?|charged|pricing|prices?|costs?|fees?|quotes?|quoted|estimates?|discounts?|markup|margin|budget|revenue|quickbooks|financial|write.off|purchase order|labor rate|hourly rate|P\.?O\.?(?=\s*#)|INV(?=\s*#))\b|\b\d{1,3}(?:,\d{3})+\.\d{2}\b|\.(?:pdf|xlsx?|docx?|csv|msg|eml|zip|png|jpe?g)\b|(?:https?|file):\/\/|[a-z]:\\|\/(?:uploads|home)\//i;
const narrative = /description|notes?|summary|body|evidence|reason|comment|remarks?|narrative|details?|resolution|reference|message|findings?|actionTaken|workPerformed|subject|historyText/i;
const privateField = /^(?:truAssetImport|importIdentity|documentRef|reportLocation|attachments?|documents|images|evidenceRef|sourceFile|fileName|fileUrl|filePath|reportUrl)$/i;

function protectedText(key, value) {
  return typeof value === 'string' && narrative.test(key) && privateText.test(value);
}

function interactionScope(user) {
  if (user.financialAccess === 'editor' || user.financialAccess === 'viewer') return {};
  return { $nor: [{ summary: privateText }, { body: privateText }] };
}

module.exports = { privateText, protectedText, privateField, interactionScope };
