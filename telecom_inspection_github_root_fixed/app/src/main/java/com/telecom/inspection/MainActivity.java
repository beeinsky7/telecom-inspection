package com.telecom.inspection;

import android.app.Activity;
import android.os.Bundle;
import android.os.Build;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.ClipData;
import android.provider.MediaStore;
import android.provider.DocumentsContract;
import android.database.Cursor;
import android.net.Uri;
import android.webkit.WebView;
import android.webkit.WebChromeClient;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.InputStream;
import android.webkit.ValueCallback;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.util.Base64;
import android.widget.Toast;
import java.io.OutputStream;
import java.util.Objects;

public class MainActivity extends Activity {
    private WebView view;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraUri;
    private Uri backupFolder;
    private PendingFile pending;
    private static final int PICK_IMAGES = 501, CAPTURE_IMAGE = 502, PICK_FOLDER = 503, SAVE_AS = 504;
    static class PendingFile { String name,base64,mime; PendingFile(String n,String b,String m){name=n;base64=b;mime=m;} }

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    @Override public void onCreate(Bundle state){super.onCreate(state);
        view=new WebView(this);
        view.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView web,WebResourceRequest request){
                Uri url=request.getUrl();
                if(!"appassets.androidplatform.net".equals(url.getHost())||!url.getPath().startsWith("/assets/"))return null;
                String path=url.getPath().substring("/assets/".length());
                if(path.contains(".."))return null;
                try {
                    InputStream input=getAssets().open(path);
                    String mime=path.endsWith(".js")?"text/javascript":path.endsWith(".json")?"application/json":"text/html";
                    return new WebResourceResponse(mime,"UTF-8",input);
                }catch(Exception ex){return null;}
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView web,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(fileCallback!=null)fileCallback.onReceiveValue(null);
                fileCallback=callback;
                try {
                    if(params.isCaptureEnabled()){
                        ContentValues vals=new ContentValues();vals.put(MediaStore.Images.Media.DISPLAY_NAME,"점검사진_"+System.currentTimeMillis()+".jpg");vals.put(MediaStore.Images.Media.MIME_TYPE,"image/jpeg");
                        cameraUri=getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,vals);
                        Intent capture=new Intent(MediaStore.ACTION_IMAGE_CAPTURE);capture.putExtra(MediaStore.EXTRA_OUTPUT,cameraUri);
                        capture.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivityForResult(capture,CAPTURE_IMAGE);
                    } else {
                        Intent pick=new Intent(Intent.ACTION_GET_CONTENT);pick.setType("image/*");pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);pick.addCategory(Intent.CATEGORY_OPENABLE);
                        startActivityForResult(Intent.createChooser(pick,"사진 선택"),PICK_IMAGES);
                    }
                    return true;
                }catch(Exception ex){fileCallback.onReceiveValue(null);fileCallback=null;Toast.makeText(MainActivity.this,"사진 선택 실패: "+ex.getMessage(),Toast.LENGTH_LONG).show();return false;}
            }
        });
        WebSettings cfg=view.getSettings();cfg.setJavaScriptEnabled(true);cfg.setDomStorageEnabled(true);cfg.setDatabaseEnabled(true);cfg.setAllowFileAccess(false);cfg.setAllowContentAccess(true);
        cfg.setAllowFileAccessFromFileURLs(false);cfg.setAllowUniversalAccessFromFileURLs(false);
        view.addJavascriptInterface(new Bridge(),"Android");
        setContentView(view);
        String uri=getPreferences(MODE_PRIVATE).getString("drive_tree",null);
        if(uri!=null)try{backupFolder=Uri.parse(uri);}catch(Exception ignored){}
        view.loadUrl("https://appassets.androidplatform.net/assets/index.html");
    }
    @Override public void onBackPressed(){if(view.canGoBack())view.goBack();else super.onBackPressed();}
    class Bridge {
        @JavascriptInterface public void chooseFolder(){runOnUiThread(()->{
            try{Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);startActivityForResult(intent,PICK_FOLDER);}catch(Exception e){toast("폴더 선택을 지원하지 않습니다. 수동 백업을 이용하세요.");}
        });}
        @JavascriptInterface public void saveFile(String name,String base64,String mime,boolean auto){runOnUiThread(()->{
            PendingFile file=new PendingFile(name,base64,mime);
            if(backupFolder!=null){try{writeFolderFile(file);if(!auto)status("Google Drive 선택 폴더에 저장: "+name);return;}catch(Exception e){if(auto){status("자동 백업 실패: "+e.getMessage());return;}backupFolder=null;}}
            if(auto){status("자동 백업 폴더를 먼저 지정해 주세요.");return;}
            savePicker(file);
        });}
        @JavascriptInterface public void shareFile(String name,String base64,String mime){runOnUiThread(()->savePicker(new PendingFile(name,base64,mime)));}
    }
    private void savePicker(PendingFile f){pending=f;Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.setType(f.mime);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.putExtra(Intent.EXTRA_TITLE,f.name);
        try{startActivityForResult(intent,SAVE_AS);}catch(ActivityNotFoundException e){toast("저장 위치를 선택할 수 없습니다.");}
    }
    private Uri lookupChild(String name) throws Exception {
        Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(backupFolder,DocumentsContract.getTreeDocumentId(backupFolder));
        try(Cursor cursor=getContentResolver().query(children,new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID,DocumentsContract.Document.COLUMN_DISPLAY_NAME},null,null,null)){
            if(cursor==null)return null;
            while(cursor.moveToNext())if(Objects.equals(cursor.getString(1),name))return DocumentsContract.buildDocumentUriUsingTree(backupFolder,cursor.getString(0));
        }
        return null;
    }
    private void writeFolderFile(PendingFile f) throws Exception{
        Uri target=lookupChild(f.name);
        if(target==null)target=DocumentsContract.createDocument(getContentResolver(),DocumentsContract.buildDocumentUriUsingTree(backupFolder,DocumentsContract.getTreeDocumentId(backupFolder)),f.mime,f.name);
        if(target==null)throw new Exception("파일 생성 실패");
        write(target,f);
    }
    private void write(Uri uri,PendingFile f) throws Exception{
        byte[] data=Base64.decode(f.base64,Base64.DEFAULT);
        try(OutputStream os=getContentResolver().openOutputStream(uri,"wt")){if(os==null)throw new Exception("쓰기 실패");os.write(data);os.flush();}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);
        if(request==PICK_IMAGES||request==CAPTURE_IMAGE){
            if(fileCallback==null)return;
            Uri[] chosen=null;
            if(result==RESULT_OK){
                if(request==CAPTURE_IMAGE&&cameraUri!=null)chosen=new Uri[]{cameraUri};
                else if(data!=null&&data.getClipData()!=null){ClipData clip=data.getClipData();chosen=new Uri[clip.getItemCount()];for(int i=0;i<clip.getItemCount();i++)chosen[i]=clip.getItemAt(i).getUri();}
                else if(data!=null&&data.getData()!=null)chosen=new Uri[]{data.getData()};
            }
            fileCallback.onReceiveValue(chosen);fileCallback=null;return;
        }
        if(request==PICK_FOLDER&&result==RESULT_OK&&data!=null&&data.getData()!=null){
            backupFolder=data.getData();try{getContentResolver().takePersistableUriPermission(backupFolder,Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);}catch(Exception ignored){}
            getPreferences(MODE_PRIVATE).edit().putString("drive_tree",backupFolder.toString()).apply();status("백업 폴더 연결 완료. 지원되는 폴더에서 자동 저장할 수 있습니다.");return;
        }
        if(request==SAVE_AS&&pending!=null){if(result==RESULT_OK&&data!=null&&data.getData()!=null){try{write(data.getData(),pending);status("파일 저장 완료: "+pending.name);}catch(Exception ex){status("파일 저장 실패: "+ex.getMessage());}}pending=null;}
    }
    private void toast(String msg){Toast.makeText(this,msg,Toast.LENGTH_LONG).show();}
    private void status(String s){view.evaluateJavascript("window.AndroidBackupStatus("+org.json.JSONObject.quote(s)+")",null);}
}
