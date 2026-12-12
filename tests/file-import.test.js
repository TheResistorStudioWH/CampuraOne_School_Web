import test from 'node:test'
import assert from 'node:assert/strict'
import {validateFile,decodeText,inspectICS,inspectDocx,inspectPDF,markdownTable} from '../src/imports/files.js'
test('file checks distinguish legacy doc, wrong extension, empty file and limits',()=>{
  assert.throws(()=>validateFile({name:'old.doc',size:10},'notice'),/save it as a .docx file/)
  assert.throws(()=>validateFile({name:'bad.exe',size:10},'ics'),/Choose a file of type ICS/)
  assert.throws(()=>validateFile({name:'empty.ics',size:0},'ics'),/empty/)
  assert.throws(()=>validateFile({name:'huge.ics',size:2097153},'ics'),/exceeds/)
  assert.equal(validateFile({name:'TABLE.ICS',size:100},'ics'),'ics')
})
test('UTF-8 BOM and line endings normalize, corrupt binary never imports',()=>{
  assert.equal(decodeText(new TextEncoder().encode('\uFEFF通知\r\n正文')),'通知\n正文')
  assert.throws(()=>decodeText(Uint8Array.from([255,254,3])),/UTF-8/)
  assert.throws(()=>decodeText(new TextEncoder().encode('a\0b')),/binary data/)
})
test('ICS checks balanced structure and supports deliberate empty weeks',()=>{
  assert.deepEqual(inspectICS('BEGIN:VCALENDAR\nVERSION:2.0\nEND:VCALENDAR'),{events:0})
  assert.throws(()=>inspectICS('BEGIN:VCALENDAR\nBEGIN:VEVENT\nEND:VCALENDAR'),/matching end marker/)
  assert.throws(()=>inspectICS('BEGIN:VCALENDAR\nEND:VCALENDAR'),/VERSION/)
})
test('renamed files and corrupt DOCX archives are rejected before conversion',()=>{
  assert.throws(()=>inspectDocx(new TextEncoder().encode('not docx').buffer),/valid DOCX/)
  const bytes=new Uint8Array(24);new DataView(bytes.buffer).setUint32(0,0x04034b50,true);assert.throws(()=>inspectDocx(bytes.buffer),/damaged/)
})

test('PDF imports are size checked and reject files without a PDF signature',()=>{
  assert.equal(validateFile({name:'notice.PDF',size:100},'notice'),'pdf')
  assert.throws(()=>inspectPDF(new TextEncoder().encode('not a PDF').buffer),/not a valid PDF/)
  assert.doesNotThrow(()=>inspectPDF(new TextEncoder().encode('%PDF-1.7').buffer))
})

test('Word paragraphs inside table cells produce valid GFM rows',()=>{
  assert.equal(markdownTable([['项目\n\n','时间'],['临时\n安排','周一 | 周二']]),'| 项目 | 时间 |\n| --- | --- |\n| 临时 安排 | 周一 \\| 周二 |')
})
