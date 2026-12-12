import test from 'node:test'
import assert from 'node:assert/strict'
import {createSchoolClient,loadSchoolState,normalize,dashboardStats} from '../src/api/schoolClient.js'
const json=data=>new Response(JSON.stringify({code:200,message:'success',data}),{headers:{'Content-Type':'application/json'}})
test('client follows paginated API and normalizes numeric IDs and system timezone timestamps',async()=>{
  const requests=[]
  const client=createSchoolClient({token:()=> 'sc_test',fetcher:async(url,options)=>{requests.push({url,options});if(url.endsWith('/system.php'))return json({status:'ok',timezone:'Asia/Manila',currency:'PHP'});const page=Number(new URL(url,'http://localhost').searchParams.get('page'));return json({total:101,items:page===1?Array.from({length:100},(_,i)=>({adID:String(i+1),version:'2',submittedAt:'2026-10-10 09:00:00'})):[{adID:'101',version:'2'}]})}})
  await client.loadSystem()
  const items=await client.list('advertisements');assert.equal(items.length,101);assert.equal(items[0].adID,1);assert.equal(items[0].submittedAt,'2026-10-10T01:00:00.000Z');assert.equal(requests[2].options.headers.Authorization,'Bearer sc_test')
})
test('multipart preserves file and encodes week arrays; JSON keeps structured target',async()=>{
  const received=[];const client=createSchoolClient({fetcher:async(url,options)=>{received.push(options);return json({})}})
  const file=new File(['BEGIN:VCALENDAR'],'table.ics',{type:'text/calendar'})
  await client.request('timetables','POST',{file,weeks:[3,5],version:1,action:'upload_temporary'})
  assert.equal(received[0].headers['Content-Type'],undefined);assert.equal(received[0].body.get('weeks'),'[3,5]');assert.equal(received[0].body.get('file').name,'table.ics')
  await client.request('announcements','PATCH',{target:{allSchool:false,classScopes:[{compoundID:1,departmentID:2,classID:3}]}})
  assert.equal(JSON.parse(received[1].body).target.classScopes[0].classID,3)
})
test('school setup sends JSON actions and an exact CSV multipart body',async()=>{
  const received=[]
  const client=createSchoolClient({fetcher:async(url,options)=>{received.push({url,options});return json({})}})
  await client.request('directory','POST',{action:'update_department',departmentID:11,departmentName:'Computing'})
  await client.request('students','POST',{action:'disable_account',studentID:101})
  const file=new File(['studentNumber'],'students.csv',{type:'text/csv'})
  await client.request('students','POST',{action:'import_csv',file})
  assert.deepEqual(JSON.parse(received[0].options.body),{action:'update_department',departmentID:11,departmentName:'Computing'})
  assert.equal(received[0].options.headers['Content-Type'],'application/json')
  assert.deepEqual(JSON.parse(received[1].options.body),{action:'disable_account',studentID:101})
  assert.equal(received[2].options.headers['Content-Type'],undefined)
  assert.deepEqual([...received[2].options.body.keys()],['action','file'])
  assert.equal(received[2].options.body.get('action'),'import_csv')
  assert.equal(received[2].options.body.get('file').name,'students.csv')
})
test('student query keeps exact student number text and page filters',async()=>{
  let requestURL=''
  const client=createSchoolClient({fetcher:async url=>{requestURL=url;return json({items:[],total:0,page:2,limit:20})}})
  await client.request('students','GET',{studentNumber:'0000101',name:'Demo',compoundID:1,departmentID:11,classID:2401,page:2,limit:20})
  const query=new URL(requestURL,'http://localhost').searchParams
  assert.equal(query.get('studentNumber'),'0000101')
  assert.equal(query.get('name'),'Demo')
  assert.equal(query.get('compoundID'),'1')
  assert.equal(query.get('departmentID'),'11')
  assert.equal(query.get('classID'),'2401')
  assert.equal(query.get('page'),'2')
  assert.equal(query.get('limit'),'20')
})
test('401, conflict and non-JSON failures are not successful writes',async()=>{
  let expired=0;const client=createSchoolClient({onUnauthorized:()=>expired++,fetcher:async()=>new Response(JSON.stringify({code:401,message:'expired'}),{status:401})})
  await assert.rejects(client.request('profile'),e=>e.status===401);assert.equal(expired,1)
  const conflict=createSchoolClient({fetcher:async()=>new Response(JSON.stringify({code:409,data:{version:4}}),{status:409})})
  await assert.rejects(conflict.request('profile','PATCH',{}),e=>e.status===409&&e.details.version===4)
  await assert.rejects(createSchoolClient({fetcher:async()=>new Response('<html>oops</html>')}).request('profile'),/unexpected response/)
})
test('CSV validation failures retain line and message details',async()=>{
  const errors=[{line:2,message:'invalid studentNumber'}]
  const client=createSchoolClient({fetcher:async()=>new Response(JSON.stringify({code:422,message:'CSV validation failed',data:{errors}}),{status:422})})
  await assert.rejects(client.request('students','POST',{action:'import_csv'}),error=>{
    assert.equal(error.status,422)
    assert.equal(error.message,'CSV validation failed')
    assert.deepEqual(error.details.errors,errors)
    return true
  })
})
test('school state loads system before normalizing business resources',async()=>{
  const calls=[]
  const client={
    async loadSystem(){
      calls.push('system')
      return {status:'ok',timezone:'Asia/Manila',currency:'PHP',checks:{database:{status:'ok'}}}
    },
    async request(resource){
      calls.push(resource)
      if(resource==='dashboard')return {data:{school:{schoolID:1},timetable:null,calendarEvents:[],notices:[],adStats:{}}}
      return {data:{items:[],total:0,page:1,limit:100}}
    },
    async list(resource){
      calls.push(`list:${resource}`)
      return []
    },
  }
  const state=await loadSchoolState(client)
  assert.equal(calls[0],'system')
  assert.deepEqual(state.system.checks,{database:{status:'ok'}})
  assert.equal(state.profile.schoolID,1)
})
test('raw original ICS is restricted to Server upload directories',async()=>{
  const urls=[];const client=createSchoolClient({fetcher:async url=>{urls.push(url);return new Response('BEGIN:VCALENDAR')}})
  assert.equal(await client.original('uploads/school_calendars/abc-123.ics'),'BEGIN:VCALENDAR')
  await assert.rejects(client.original('https://untrusted.test/token'));await assert.rejects(client.original('uploads/school_calendars/../../config/database.php'));assert.equal(urls.length,1)
})
test('dashboard uses authoritative API metrics and sparse seven day trend',()=>{
  const stats=dashboardStats({date:'2026-10-10',adStats:{pendingCount:'0',averageWaitingHours:'1.23',approvalRate:null,processedThisWeek:'2',quoteTotal:'100',quoteTotals:[{currency:'php',amount:'100'}],activeAds:[{type:'S',count:'1'}],rejectionReasons:[],reviewTrend:[{date:'2026-10-09',action:'approve',count:'2'}],totalRevenue:null}})
  assert.equal(stats.activeAdsCount,1);assert.equal(stats.dailyMetrics.length,7);assert.equal(stats.dailyMetrics[5].approved,2);assert.equal(stats.totalRevenue,null);assert.equal(stats.approvalRate,null)
  assert.deepEqual(stats.quoteTotals,[{currency:'PHP',amount:100}]);assert.equal(stats.quoteTotal,100)
  assert.equal(normalize({studentNumber:'00001',schoolID:'2'}).studentNumber,'00001')
})
