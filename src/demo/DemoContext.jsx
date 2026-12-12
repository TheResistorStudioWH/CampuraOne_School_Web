import { translateUi } from "../localization.js"
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createDemoState, runDemoCommand } from './schoolDemo.js'
import {
  importDemoStudents,
  queryDemoStudents,
  runDemoDirectoryCommand,
  runDemoStudentCommand,
} from './schoolSetupDemo.js'
import { loadSchoolState } from '../api/schoolClient.js'
import { createRuntime } from '../config/runtime.js'
import ServerLoadingSkeleton from '../components/ServerLoadingSkeleton.jsx'
import {
  buildCsvImportRequest,
  buildDirectoryRequest,
  buildStudentQuery,
  buildStudentRequest,
  omitImportSecrets,
} from '../features/schoolSetup/requests.js'

import { createMapDemo } from './mapDemo.js'

const Context=createContext(null)
export function DemoProvider({children,client=null,session=null,onLogout}) {
  const [state,setState]=useState(()=>client?null:createDemoState())
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[refreshing,setRefreshing]=useState(false)
  const [mapRefreshVersion,setMapRefreshVersion]=useState(0)
  const latest=useRef(state),locked=useRef(false),generation=useRef(0)
  const isDemo=!client
  const runtime=useMemo(()=>createRuntime(state?.system),[state?.system])
  const [mapDemo]=useState(createMapDemo)
  const mapRequest=useCallback((method,input)=>client?client.request('maps',method,input):mapDemo(method,input),[client,mapDemo])
  const commit=useCallback(next=>{latest.current=next;setState(next)},[])
  const refresh=useCallback(async signal=>{
    if(isDemo){commit(createDemoState());setError('');setMapRefreshVersion(v=>v+1);return}
    const serial=++generation.current
    setRefreshing(true)
    try {const next=await loadSchoolState(client,signal);if(serial===generation.current&&!signal?.aborted){commit(next);setError('');setMapRefreshVersion(v=>v+1)}}
    catch(e){if(e.name!=='AbortError')setError(e.message);throw e}
    finally{if(serial===generation.current)setRefreshing(false)}
  },[client,commit,isDemo])
  useEffect(()=>{
    if(!client)return
    const controller=new AbortController()
    Promise.resolve().then(()=>{if(!controller.signal.aborted)return refresh(controller.signal)}).catch(()=>{})
    return ()=>controller.abort()
  },[client,refresh])
  const execute=useCallback(async(resource,method,input)=>{
    if(locked.current)throw new Error(translateUi("上一项操作尚未完成，请稍后再试。"))
    locked.current=true;setBusy(true)
    try {
      if(isDemo){const result=runDemoCommand(latest.current,resource,method,input);commit(result.state);return result.response}
      let result
      try {result=await client.request(resource,method,input)}catch(e){if(e.status===409)await refresh().catch(()=>{});throw e}
      try {await refresh()}catch{setError(translateUi("操作已保存，但最新数据读取失败。请刷新数据，不要重复提交。"))}
      return result
    } finally{locked.current=false;setBusy(false)}
  },[client,commit,isDemo,refresh])
  const history=useCallback(async(resource,id)=>{
    if(isDemo)return
    const logs=await client.list(resource,{id,action:'history'})
    commit({...latest.current,logs:[...latest.current.logs.filter(l=>!(l.resourceID===id&&l.resource===({advertisements:'advertisement',announcements:'announcement'})[resource])),...logs]})
  },[client,commit,isDemo])
  const findStudents=useCallback(async(query,by='studentNumber',signal)=>{
    if(!query.trim())return []
    if(isDemo){
      return queryDemoStudents(latest.current,{[by]:query},1,100).items
    }
    return client.list('students',{[by]:query},{signal})
  },[client,isDemo])
  const getDirectory=useCallback(async signal=>{
    if(isDemo)return structuredClone(latest.current.directory)
    return client.request('directory','GET',{}, {signal}).then(response=>response.data)
  },[client,isDemo])
  const getStudents=useCallback(async(filters={},page=1,limit=20,signal)=>{
    if(isDemo)return queryDemoStudents(latest.current,filters,page,limit)
    return client.request('students','GET',buildStudentQuery(filters,page,limit),{signal}).then(response=>response.data)
  },[client,isDemo])
  const getSystem=useCallback(async signal=>{
    if(isDemo)return structuredClone(latest.current.system)
    return client.request('system','GET',{}, {signal}).then(response=>response.data)
  },[client,isDemo])
  const updateDirectory=useCallback(async(action,input)=>{
    if(isDemo){
      const next=structuredClone(latest.current)
      const data=runDemoDirectoryCommand(next,action,input)
      commit(next)
      return {code:200,message:'success',data}
    }
    return client.request('directory','POST',buildDirectoryRequest(action,input))
  },[client,commit,isDemo])
  const updateStudent=useCallback(async(action,input)=>{
    if(isDemo){
      const next=structuredClone(latest.current)
      const data=runDemoStudentCommand(next,action,input)
      commit(next)
      return {code:200,message:'success',data}
    }
    return client.request('students','POST',buildStudentRequest(action,input))
  },[client,commit,isDemo])
  const importStudents=useCallback(async file=>{
    if(isDemo){
      const text=await file.text()
      const result=importDemoStudents(latest.current,text)
      if(!result.data.errors.length)commit(result.state)
      return {code:200,message:'success',data:omitImportSecrets(result.data)}
    }
    return client.request('students','POST',buildCsvImportRequest(file)).then(
      response=>({...response,data:omitImportSecrets(response.data)}),
    )
  },[client,commit,isDemo])
  const original=useCallback(async(kind,version)=>{
    return isDemo?latest.current.fileContents[`${kind}:${version.versionID}`]:client.original(version.filePath)
  },[client,isDemo])
  const changePassword=useCallback(async input=>{if(isDemo)return {data:{demo:true}};await client.request('password','POST',input);await onLogout()},[client,isDemo,onLogout])
  const refreshSafely=useCallback(()=>refresh().catch(()=>{}),[refresh])
  const context=useMemo(()=>({mapRequest,mapRefreshVersion,state,runtime,execute,changePassword,isDemo,busy,refreshing,session,history,findStudents,getDirectory,getStudents,getSystem,updateDirectory,updateStudent,importStudents,original,onLogout,refresh:refreshSafely}),[mapRequest,mapRefreshVersion,state,runtime,execute,changePassword,isDemo,busy,refreshing,session,history,findStudents,getDirectory,getStudents,getSystem,updateDirectory,updateStudent,importStudents,original,onLogout,refreshSafely])
  if(!state)return <div className="server-load-state"><ServerLoadingSkeleton label={error?translateUi("学校资料读取失败"):translateUi("正在读取学校资料")} />{error&&<section className="connection-state" role="alert"><h2>{translateUi("无法加载工作台")}</h2><p>{error}</p><button className="primary-action" disabled={refreshing} onClick={context.refresh}>{translateUi("重新读取")}</button><button className="quiet-action" onClick={onLogout}>{translateUi("返回登录")}</button></section>}</div>
  return <Context.Provider value={context}><div className={`server-data-frame ${busy||refreshing?'is-waiting':''}`} aria-busy={busy||refreshing}>{(busy||refreshing)&&<div className="server-wait-skeleton" role="status" aria-label={translateUi("正在等待服务器响应")}><span/><span/><span/><span/></div>}{error&&<div className="connection-banner" role="alert">{error}<button disabled={busy||refreshing} onClick={context.refresh}>{translateUi("刷新数据")}</button></div>}<fieldset className="school-workspace-lock" disabled={busy||refreshing}>{children}</fieldset></div></Context.Provider>
}
// eslint-disable-next-line react-refresh/only-export-components
export function useSchoolDemo(){return useContext(Context)}
