---
title: "JNI와 FFM API"
date: "2026-12-16T13:55:41+09:00"
description: "자바에서 같은 getpid() 함수를 JNI와 FFM API로 호출하며 두 방식에 필요한 코드와 호출 과정을 비교합니다."
category: "JAVA"
tags: ["Java", "JVM", "JNI", "FFM API"]
---

<style>
.jp-contrast,.jp-route,.jp-compare{word-break:keep-all;overflow-wrap:anywhere;line-height:1.65;font-size:15px;color:var(--ink-2)}
.jp-contrast{display:grid;grid-template-columns:1fr 1.12fr;gap:12px;margin:26px 0}
.jp-contrast>div{display:grid;grid-template-rows:auto 1fr auto;gap:10px;padding:14px;border:1px solid var(--rule-soft)}
.jp-contrast>div code{display:block;padding:10px;background:var(--paper-2);font:13px/1.7 var(--font-mono);word-break:normal}
.jp-contrast small{font-size:13px}
.jp-contrast em,.jp-contrast small strong{font-style:normal;font-weight:700;color:light-dark(#ad2d32,#ff999f)}
.jp-contrast>div+div em,.jp-contrast>div+div small strong{color:light-dark(#086540,#86e3bf)}
.jp-route{display:grid;align-items:center;grid-template-columns:1fr auto 1.28fr auto .85fr;text-align:center;background:var(--paper-2);padding:18px 10px;gap:8px;margin:26px 0;font-size:14px}
.jp-route div code{padding:4px 0 0;display:block;font:600 14px/1.65 var(--font-mono);background:transparent}
.jp-route span,.jp-route div:nth-child(3),.jp-route div:nth-child(3) code{color:var(--accent-text)}
.jp-route span{font-size:22px}
.jp-route.jp-foreign span,.jp-route.jp-foreign div:nth-child(3),.jp-route.jp-foreign div:nth-child(3) code{color:light-dark(#a34400,#ffb577)}
.jp-more{margin:24px 0;border-block:1px solid var(--rule-soft)}
.jp-more summary{padding:14px 0;font-size:16px;font-weight:700;color:var(--accent-text);word-break:keep-all}
table.jp-compare{display:table;width:100%;table-layout:fixed;overflow:visible;font-size:15px}
table.jp-compare :is(th,td){padding:14px 10px;vertical-align:top}
table.jp-compare th:first-child{width:18%}
table.jp-compare thead th{background:var(--paper-2)}
table.jp-compare thead th:nth-child(2){color:var(--accent-text);background:var(--highlight)}
table.jp-compare thead th:last-child{color:light-dark(#a34400,#ffb577);background:light-dark(#fff3e9,#3c291d)}
table.jp-compare small{display:block;margin-top:5px;color:var(--ink-3);font:13px/1.55 var(--font-mono)}
@media(max-width:740px){
 .jp-contrast{grid-template-columns:1fr}
 .jp-route{grid-template-columns:1fr;gap:4px}
 .jp-route span{line-height:1;transform:rotate(90deg)}
 table.jp-compare,table.jp-compare :is(tbody,tr,td,th){display:block;width:100%}
 table.jp-compare thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
 table.jp-compare tbody th:first-child{width:100%;background:var(--paper-2);padding:9px;border-bottom:0}
 table.jp-compare tbody td{display:grid;grid-template-columns:66px minmax(0,1fr);align-items:start;padding:10px 4px}
 table.jp-compare td:before{content:"JNI";color:var(--accent-text);font-size:13px;font-weight:700}
 table.jp-compare td:last-child:before{content:"FFM API";color:light-dark(#a34400,#ffb577)}
 table.jp-compare td small{grid-column:2}
}
</style>

macOS에서 C 프로그램은 `getpid()`로 자신의 프로세스 번호를 읽습니다. 같은 맥에서 자바 코드에 `getpid()`를 그대로 쓰면 컴파일 오류가 납니다.

자바 컴파일러는 `getpid()`를 보면 **인자 없이 호출할 수 있는 자바 메서드**를 찾습니다. macOS가 같은 이름의 함수를 제공해도 자바에 해당 메서드가 자동으로 생기지는 않습니다.

맥에서 자바 표준 라이브러리는 프로세스 번호를 처음 읽을 때 **JNI를 사용해 macOS의 `getpid()`를 호출합니다.**

## 자바에서 getpid()를 바로 호출할 수 없는 이유

운영체제는 실행 중인 프로그램을 구분하려고 각 프로세스에 번호를 붙입니다. 이 번호가 **PID**입니다. macOS와 리눅스에서는 [`getpid()`](https://developer.apple.com/library/archive/documentation/System/Conceptual/ManPages_iPhoneOS/man2/getpid.2.html)로 자기 프로세스의 번호를 알아낼 수 있습니다. POSIX는 이런 운영체제 기능의 이름과 사용법을 정한 표준입니다.

<div class="jp-contrast">
  <div><b>자바에 함수 이름만 쓰면</b><code>int pid = <em>getpid()</em>;</code><small><strong>컴파일 오류</strong>　cannot find symbol</small></div>
  <div><b>자바 표준 메서드를 부르면</b><code>long pid = <em>ProcessHandle.current().pid()</em>;</code><small><strong>실행 성공</strong>　이 예제의 PID는 62289입니다.</small></div>
</div>

C에서는 `<unistd.h>`를 포함하면 컴파일러가 `getpid()`의 선언을 읽을 수 있습니다. 맥에서 C 실행 파일을 만들 때는 컴파일러가 `-lSystem` 옵션을 자동으로 넣어 `getpid()`를 제공하는 시스템 라이브러리 `libSystem`을 연결합니다.

첫 번째 코드에서 `cannot find symbol` 오류가 발생하는 이유는 자바 컴파일러가 `getpid()`라는 자바 메서드의 선언을 찾지 못했기 때문입니다.

두 번째 코드는 자바 표준 라이브러리에 이미 있는 메서드 두 개를 씁니다. `ProcessHandle.current()`로 지금 실행 중인 프로세스를 나타내는 객체를 얻고, 그 객체의 `pid()`를 불러 번호를 받습니다. `ProcessHandle`은 `String`처럼 `java.lang`에 들어 있어 `import` 없이 쓸 수 있습니다.

### 같은 자바 코드로 macOS와 Windows에서 PID를 읽는 과정

맥에서 아래 `JavaPid.java`를 컴파일하면 `JavaPid.class` 파일이 만들어집니다. 호환되는 자바 실행 환경이 설치된 Windows PC에서도 이 파일을 그대로 실행할 수 있습니다.

```java
class JavaPid {
    public static void main(String[] args) {
        long pid = ProcessHandle.current().pid();
        System.out.println(pid);
    }
}
```

`JavaPid.class`에는 `current()`와 `pid()`를 차례로 호출하는 코드가 들어 있습니다. **실제로 PID를 읽는 코드는 각 컴퓨터에 설치한 자바 개발 키트(JDK)에 있습니다.** 맥용 JDK는 `getpid()`를, Windows용 JDK는 `GetCurrentProcessId()`를 호출합니다.

운영체제와 CPU에 맞춰 컴파일한 코드를 **네이티브 코드**라고 합니다. 자바 가상 머신(JVM)은 JDK 내부의 `getCurrentPid0()` 메서드를 각 운영체제용 네이티브 코드에 연결합니다. 자바와 네이티브 코드가 서로를 호출할 때 따르는 규칙이 <strong>JNI(Java Native Interface)</strong>입니다.

<style>
.jpid-flow{margin:32px 0;border-block:2px solid var(--rule);color:var(--ink);font:inherit;word-break:keep-all;overflow-wrap:anywhere;line-height:1.55}
.jpid-flow figcaption{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 16px;border-bottom:1px solid var(--rule-soft);padding:14px 0;font-weight:700;font-size:17px}
.jpid-flow small{display:block;font-size:14px;color:var(--ink-3);font-weight:400}
.jpid-flow{text-align:center}
.jpid-flow .jpid-node{padding:18px 8px 0}
.jpid-flow .jpid-node+.jpid-node:before{content:"↓";display:block;margin:-13px auto 5px;font-size:21px;color:var(--accent-text)}
.jpid-flow .jpid-node code,.jpid-flow .jpid-branch code{display:block;background:transparent;font-size:clamp(13px,2vw,16px);font-weight:600;line-height:1.6;padding:4px 0;overflow-wrap:anywhere}
.jpid-flow a{font-size:13px;overflow-wrap:anywhere}
.jpid-flow .jpid-jni{display:table;margin:14px auto 0;color:var(--accent-text);font-weight:700;background:var(--highlight);padding:5px 20px;font-size:14px}
.jpid-flow .jpid-split{display:grid;grid-template-columns:1fr 1fr;gap:12px;position:relative;padding:28px 0 18px}
.jpid-flow .jpid-split:before,.jpid-flow .jpid-split:after{content:"";position:absolute;top:0;left:50%;height:14px;border-left:1px solid var(--accent)}
.jpid-flow .jpid-split:after{top:14px;left:25%;right:25%;border:1px solid var(--accent);border-bottom:0}
.jpid-flow .jpid-branch{background:var(--paper-2);padding:14px 4px;border-top:2px solid var(--accent);min-width:0}
.jpid-flow .jpid-branch b{display:block;font-size:14px}
.jpid-flow .jpid-branch code{font-size:14px}
.jpid-flow .jpid-return{border-top:1px dashed var(--rule-soft);padding:13px 4px;font-size:15px}
@media(max-width:680px){
 .jpid-flow .jpid-split{grid-template-columns:1fr;gap:8px;padding:17px 0 12px}
 .jpid-flow .jpid-split:before{height:17px}
 .jpid-flow .jpid-split:after{display:none}
 .jpid-flow .jpid-branch{padding:10px 4px}
 .jpid-flow .jpid-branch code{font-size:13px}
 .jpid-flow figcaption{text-align:left}
}
</style>
<figure class="jpid-flow" aria-labelledby="jpid-path">
  <figcaption id="jpid-path">OpenJDK가 현재 프로세스의 PID를 얻는 과정<small>파일명을 누르면 해당 소스 코드가 열립니다.</small></figcaption>
  <div class="jpid-node"><small>내 프로그램에서 호출한 자바 메서드</small><code>ProcessHandle.current().pid()</code><a href="https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/java.base/share/classes/java/lang/ProcessHandle.java#L128-L130">ProcessHandle.java ↗</a></div>
  <div class="jpid-node"><small>현재 프로세스의 정보를 처음 준비할 때만 호출</small><code>private static native long getCurrentPid0();</code><a href="https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/java.base/share/classes/java/lang/ProcessHandleImpl.java#L287">ProcessHandleImpl.java ↗</a></div>
  <div class="jpid-jni">JNI로 연결</div>
  <div class="jpid-split">
    <div class="jpid-branch"><b>macOS · 리눅스</b><code>pid_t pid = getpid();</code><a href="https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/java.base/unix/native/libjava/ProcessHandleImpl_unix.c#L265-L267">ProcessHandleImpl_unix.c ↗</a></div>
    <div class="jpid-branch"><b>Windows</b><code>DWORD pid = GetCurrentProcessId();</code><a href="https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/java.base/windows/native/libjava/ProcessHandleImpl_win.c#L137-L139">ProcessHandleImpl_win.c ↗</a></div>
  </div>
  <div class="jpid-return">이후 <code>pid()</code>를 부르면 처음에 저장한 번호를 그대로 돌려줍니다.</div>
</figure>

OpenJDK의 [초기화 코드](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/java.base/share/classes/java/lang/ProcessHandleImpl.java#L78-L79)는 `getCurrentPid0()`로 PID를 한 번 읽어 보관합니다. 이후 [`pid()`](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/java.base/share/classes/java/lang/ProcessHandleImpl.java#L269-L271)는 저장해 둔 번호를 돌려줍니다.

<details class="jp-more">
<summary>자바 코드만 썼는데도 JNI가 쓰였는지 직접 확인하기</summary>

위의 `JavaPid.java`를 HotSpot에서 실행할 때 JNI 연결 로그를 켜면 JVM이 어떤 메서드를 네이티브 코드에 연결하는지 볼 수 있습니다.

```bash
java -Xlog:jni+resolve=debug JavaPid.java | grep -E 'ProcessHandleImpl.getCurrentPid0|^[[:digit:]]+$'
```

```text
[Dynamic-linking native method java.lang.ProcessHandleImpl.getCurrentPid0 ... JNI]
62289
```

첫 줄은 JVM이 `ProcessHandleImpl.getCurrentPid0()`를 네이티브 구현에 연결했다는 뜻입니다. 시간과 로그 분류는 생략했습니다. 마지막 숫자는 프로그램을 실행할 때마다 달라질 수 있습니다.

</details>

## 01. JNI로 현재 프로세스의 PID 읽기

이 예제에서는 JNI로 자바 메서드 `JniPid.current()`와 macOS의 `getpid()`를 연결합니다. 같은 프로세스에서 `JniPid.current()`와 `ProcessHandle.current().pid()`를 호출해 두 메서드가 같은 번호를 돌려주는지 확인합니다.

<div class="jp-route" role="group" aria-label="JNI 호출 순서">
  <div>자바에서 호출<code>JniPid.current()</code></div><span aria-hidden="true">→</span>
  <div>직접 만들 연결 함수<code>Java_JniPid_current</code></div><span aria-hidden="true">→</span>
  <div>macOS가 제공<code>getpid()</code></div>
</div>

### 1. 자바에 메서드를 선언합니다

`JniPid.java`에서 `current()`를 인자 없이 정수를 반환하는 메서드로 선언합니다. `native`는 이 메서드의 본문을 네이티브 코드로 구현한다는 뜻입니다.

```java
public class JniPid {
    static {
        System.loadLibrary("pidbridge");
    }

    static native int current();

    public static void main(String[] args) {
        long javaPid = ProcessHandle.current().pid();
        int jniPid = current();

        System.out.println("Java = " + javaPid);
        System.out.println("JNI  = " + jniPid);
        System.out.println("같은 프로세스? " + (javaPid == jniPid));
    }
}
```

`JniPid` 클래스를 초기화할 때 `static` 블록이 실행됩니다. 이때 `System.loadLibrary("pidbridge")`가 잠시 뒤 만들 `libpidbridge.dylib`를 불러옵니다. 파일 이름의 `lib`와 `.dylib`는 macOS에서 자바가 붙여 줍니다.

### 2. 헤더에서 연결 함수의 이름을 확인합니다

```bash
javac -h . JniPid.java
```

자바 컴파일러는 실행용 `JniPid.class`와 연결 함수의 선언을 담은 `JniPid.h`를 만듭니다. `-h` 뒤의 점은 헤더 파일을 지금 폴더에 만들라는 뜻입니다. `JniPid.h`에서 확인할 부분은 두 줄입니다.

```c
JNIEXPORT jint JNICALL Java_JniPid_current
  (JNIEnv *, jclass);
```

이 예제에서는 JNI의 이름 규칙에 따라 `Java_` 뒤에 클래스 이름 `JniPid`와 메서드 이름 `current`가 붙습니다. JVM이 이 이름으로 찾을 함수를 C에서 구현합니다.

<details class="jp-more">
<summary>컴파일러가 만든 JniPid.h 전체 보기</summary>

헤더의 `()I`는 인자가 없고 반환값이 자바의 `int`라는 뜻입니다.

```c
/* DO NOT EDIT THIS FILE - it is machine generated */
#include <jni.h>
/* Header for class JniPid */

#ifndef _Included_JniPid
#define _Included_JniPid
#ifdef __cplusplus
extern "C" {
#endif
/*
 * Class:     JniPid
 * Method:    current
 * Signature: ()I
 */
JNIEXPORT jint JNICALL Java_JniPid_current
  (JNIEnv *, jclass);

#ifdef __cplusplus
}
#endif
#endif
```

</details>

### 3. 연결 함수 안에서 getpid()를 호출합니다

`pidbridge.c`에 헤더의 선언을 옮기고 매개변수에 이름을 붙입니다. 함수 본문은 한 줄입니다. 운영체제에 PID를 물어보고 그 값을 자바에 돌려줍니다.

```c
#include "JniPid.h"
#include <unistd.h>

JNIEXPORT jint JNICALL Java_JniPid_current(JNIEnv *env, jclass cls) {
    return (jint) getpid();
}
```

`env`와 `cls`는 JVM이 넘겨 줍니다. `env`는 C에서 JVM의 기능을 호출할 때 쓰고, `cls`는 이 정적 메서드를 선언한 `JniPid` 클래스를 가리킵니다. 자바에서 `JniPid.current()`를 부를 때는 인자를 넘기지 않습니다.

### 4. 자바가 불러올 라이브러리를 만듭니다

```bash
cc -dynamiclib -I"$JAVA_HOME/include" \
   -I"$JAVA_HOME/include/darwin" \
   pidbridge.c -o libpidbridge.dylib
```

두 `-I` 옵션은 C 컴파일러에 JDK의 헤더 파일을 찾을 위치를 알려 줍니다. `-dynamiclib`로 프로그램이 실행 중에 불러올 수 있는 라이브러리를 만들고, `-o` 뒤에 결과 파일 이름을 적습니다.

### 5. 자바에서 호출하고 두 값을 비교합니다

```bash
java --enable-native-access=ALL-UNNAMED -Djava.library.path=. JniPid
```

`-Djava.library.path=.`는 현재 폴더에서 `libpidbridge.dylib`를 찾으라는 뜻입니다.

[`--enable-native-access`](https://docs.oracle.com/en/java/javase/25/core/restricted-methods.html)는 네이티브 라이브러리를 불러오고 사용할 권한을 줍니다. `ALL-UNNAMED`는 **이름 없는 모든 모듈**을 뜻합니다. JVM은 클래스 경로에서 불러온 코드를 이름 없는 모듈에 넣습니다. 같은 클래스 경로에 다른 JAR을 추가하면 그 코드도 `JniPid`와 같은 권한을 받습니다.

```text
Java = 62300
JNI  = 62300
같은 프로세스? true
```

두 번호가 같습니다. C로 작성한 연결 함수도 **지금 실행 중인 자바 프로세스 안에서** 실행됐기 때문입니다.

## 02. FFM으로 같은 getpid() 호출하기

JNI 예제에서는 `pidbridge.c`에 `getpid()`를 호출하는 연결 함수를 작성했습니다. FFM을 쓰면 자바 코드에서 `getpid`의 주소를 찾고 인자와 반환 타입을 지정해 직접 호출할 수 있습니다.

<strong>FFM API(Foreign Function &amp; Memory API)</strong>는 JDK 22에서 정식 API가 됐습니다. 자바에서 외부 함수를 호출하고, 그 함수와 데이터를 주고받는 메모리를 관리할 수 있습니다. 이 예제에서는 `FfmPid.java` 한 파일이면 충분합니다. 방금 만든 `libpidbridge.dylib`도 필요 없습니다.

<div class="jp-route jp-foreign" role="group" aria-label="FFM 호출 순서">
  <div>자바에서 호출<code>FfmPid.current()</code></div><span aria-hidden="true">→</span>
  <div>연결한 함수 실행<code>getpid.invokeExact()</code></div><span aria-hidden="true">→</span>
  <div>macOS가 제공<code>getpid()</code></div>
</div>

```java
import java.lang.foreign.*;  // FFM API
import java.lang.invoke.MethodHandle;  // 호출할 대상을 담는 클래스

public class FfmPid {
    // invokeExact()가 던질 수 있는 예외를 호출한 쪽에 넘깁니다.
    static int current() throws Throwable {
        // 현재 운영체제와 CPU의 함수 호출 규칙을 아는 링커를 얻습니다.
        Linker linker = Linker.nativeLinker();

        // 기본 라이브러리에서 함수 주소를 검색할 객체를 얻습니다.
        SymbolLookup lookup = linker.defaultLookup();

        // find()가 찾은 getpid의 주소를 MemorySegment로 받습니다.
        // 검색 결과인 Optional이 비어 있으면 orElseThrow()가 예외를 던집니다.
        MemorySegment address = lookup.find("getpid").orElseThrow();

        // getpid()는 인자 없이 32비트 정수를 반환하므로 반환 타입만 적습니다.
        FunctionDescriptor type =
                FunctionDescriptor.of(ValueLayout.JAVA_INT);

        // 함수 주소와 타입을 연결해 자바에서 호출할 수 있는 객체를 만듭니다.
        MethodHandle getpid = linker.downcallHandle(address, type);

        // 여기서 getpid()를 실행합니다. (int)는 앞서 정한 반환 타입과 일치해야 합니다.
        return (int) getpid.invokeExact();
    }

    public static void main(String[] args) throws Throwable {
        long javaPid = ProcessHandle.current().pid();
        int ffmPid = current();

        System.out.println("Java = " + javaPid);
        System.out.println("FFM  = " + ffmPid);
        System.out.println("같은 프로세스? " + (javaPid == ffmPid));
    }
}
```

```bash
javac FfmPid.java
java --enable-native-access=ALL-UNNAMED FfmPid
```

`FfmPid`도 macOS의 `getpid()`를 호출하므로 실행 명령에 `--enable-native-access=ALL-UNNAMED`를 지정합니다. JNI 예제에서는 `System.loadLibrary`로 라이브러리를 불러올 때, 여기서는 [`linker.downcallHandle(address, type)`](https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/lang/foreign/Linker.html)으로 함수를 연결할 때 JVM이 네이티브 접근 권한을 확인합니다.

```text
Java = 62319
FFM  = 62319
같은 프로세스? true
```

`java` 명령을 실행할 때마다 새 프로세스가 시작되므로 JNI 예제와 FFM 예제의 PID는 다를 수 있습니다. 각 예제에서는 **한 프로세스에서 읽은 두 번호**를 비교합니다.

## 03. JNI와 FFM API의 차이

두 프로그램 모두 macOS의 `getpid()`를 호출합니다. JNI 예제는 C로 연결 함수를 구현하고, FFM 예제는 자바에서 호출에 필요한 `MethodHandle`을 만듭니다.

<table class="jp-compare" aria-label="JNI와 FFM API로 getpid 호출하기">
  <thead><tr><th scope="col">비교 항목</th><th scope="col">JNI</th><th scope="col">FFM API</th></tr></thead>
  <tbody>
    <tr><th scope="row">호출 방법</th><td><div>자바에서 <code>native</code> 메서드를 선언하고 C에서 그 메서드를 구현했습니다.</div></td><td><div>자바에서 <code>getpid</code>를 찾고 인자와 반환 타입을 지정했습니다.</div></td></tr>
    <tr><th scope="row">호출하는 줄</th><td><div><code>return (jint) getpid();</code><small>pidbridge.c</small></div></td><td><div><code>return (int) getpid.invokeExact();</code><small>FfmPid.java</small></div></td></tr>
    <tr><th scope="row">직접 빌드한 파일</th><td><div><code>JniPid.class</code>와 연결용 라이브러리 <code>libpidbridge.dylib</code></div></td><td><div><code>FfmPid.class</code> 한 개</div></td></tr>
  </tbody>
</table>

FFM 예제에서는 연결용 라이브러리 `libpidbridge.dylib`를 생략할 수 있습니다. `getpid()`를 제공하는 macOS의 `libSystem`은 두 방식 모두 필요합니다.

### 연동 방식 선택 기준

- **자바 표준 API가 있다면** 해당 메서드를 사용하면 됩니다. PID를 구할 때는 `ProcessHandle.current().pid()` 한 줄이면 충분합니다. 운영체제별 함수 연결은 JDK가 맡습니다.
- **외부 함수를 새로 연결한다면** 라이브러리가 FFM으로 호출할 수 있는 함수를 공개했는지 확인합니다. 그 함수의 이름과 타입을 알면 이 예제처럼 자바에서 연결할 수 있습니다.
- **이미 JNI 구현이 있다면** 라이브러리가 제공하는 자바 메서드를 그대로 호출할 수 있습니다. FFM으로 옮길 때는 직접 관리하던 연결 코드와 배포할 파일이 얼마나 줄어드는지 비교합니다.

**두 방식 모두 네이티브 함수를 자바 앱과 같은 프로세스에서 실행합니다.** FFM을 써도 외부 함수 내부에서 잘못된 메모리 주소에 접근하는 것까지 막아 주지는 못합니다. 심각한 오류가 나면 JVM이 종료될 수도 있습니다.

## 부록. 1,000 TPS에서 JNI와 FFM API를 쓰면 어떤 비용이 들까요?

앞의 `JniPid.current()`와 `FfmPid.current()`는 모두 `getpid()`를 호출합니다. 라이브러리를 불러오고 함수를 연결하는 준비가 끝났다고 가정하면, 한 번 호출할 때 걸리는 시간은 두 부분으로 나눌 수 있습니다. **자바와 네이티브 코드 사이를 오가는 시간**과 **함수 안에서 실제로 일하거나 기다리는 시간**입니다.

### 자바 메서드와 네이티브 함수는 호출 비용이 왜 다를까요?

두 정수를 더하는 `add`를 자바와 C로 각각 만들었다고 가정합니다. 두 함수 모두 덧셈을 한 번만 합니다. **같은 덧셈이라도 자바 메서드를 호출할 때보다 JNI나 FFM으로 C 함수를 호출할 때 보통 비용이 더 듭니다.**

```java
static int add(int x, int y) {
    return x + y;
}
```

JIT 컴파일러가 `add(a, b)`를 인라이닝하면 메서드 호출은 사라지고 `a + b`만 남습니다.

JNI나 FFM으로 이미 컴파일된 C 함수를 호출할 때는 JIT 컴파일러가 보통 그 함수 안의 `x + y`까지 가져올 수 없습니다. 예를 들어 애플 실리콘 맥에서 OpenJDK가 기본 설정으로 C 함수를 호출하면 덧셈 외에 다음 작업도 수행합니다.

1. **호출할 때** JVM은 C 함수의 호출 규칙에 맞춰 두 정수를 전달하고, 현재 스레드가 네이티브 코드를 실행 중이라고 기록합니다. ([JNI 호출 코드](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/hotspot/cpu/aarch64/sharedRuntime_aarch64.cpp#L1825-L1833) · [FFM 호출 코드](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/hotspot/cpu/aarch64/downcallLinker_aarch64.cpp#L211-L231))
2. **돌아올 때** JVM은 가비지 컬렉션(GC) 등을 위해 이 스레드를 잠시 멈춰야 하는지 확인한 뒤 자바 코드 실행을 이어 갑니다. ([JNI 복귀 코드](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/hotspot/cpu/aarch64/sharedRuntime_aarch64.cpp#L1859-L1889) · [FFM 복귀 코드](https://github.com/openjdk/jdk/blob/jdk-25%2B36/src/hotspot/cpu/aarch64/downcallLinker_aarch64.cpp#L281-L302))

JNI와 FFM 모두 호출하던 스레드가 그대로 C 함수를 실행합니다. 호출할 때마다 새 스레드를 만들지는 않습니다.

<details class="jp-more">
<summary>앞의 PID 예제에서 인라이닝이 적용된 코드 확인하기</summary>

`ProcessHandle.current().pid()`와 `JniPid.current()`를 같은 반복문에서 각각 20만 번 호출했을 때 HotSpot의 인라이닝 로그에 다음 두 줄이 나타났습니다.

```text
@ 14   java.lang.ProcessHandleImpl::pid (5 bytes)   inline
@ 22   JniPid::current (0 bytes)   failed to inline: native method
```

`pid()`는 저장해 둔 번호를 읽는 코드가 호출한 자리에 들어갔습니다. `JniPid.current()`는 네이티브 메서드여서 C 함수 본문을 가져오지 못했습니다. 두 메서드는 PID를 얻는 방식도 다르므로 이 로그로 호출 비용의 차이를 계산할 수는 없습니다.

</details>

덧셈 한 번처럼 짧은 작업은 호출 비용이 전체 시간에서 큰 비중을 차지할 수 있습니다. C로 계산할 때 절약되는 시간이 추가 호출 비용보다 크면 전체 실행 시간은 짧아집니다.

### 1,000 TPS에서 호출 비용은 얼마나 쌓일까요?

TPS(Transactions Per Second)는 1초에 처리를 마친 건수입니다. 여기서는 요청 하나에 응답을 마치면 한 건으로 셉니다. 자바 프로세스 하나의 목표 처리량은 1,000 TPS입니다.

두 함수의 계산 시간은 같고, **네이티브 함수를 한 번 호출할 때마다 자바 메서드보다 CPU 시간을 1µs 더 쓴다**고 가정합니다. 그러면 1초 동안 얼마나 차이가 날까요? 1µs는 계산을 위해 임의로 정한 값입니다. 실제 차이는 JVM의 최적화 여부와 호출 방식, 전달하는 데이터에 따라 달라집니다.

| 요청 한 건당 호출 | 초당 호출 | 1초 동안 더 쓰는 CPU 시간 |
| ---: | ---: | ---: |
| 1회 | 1,000회 | 1ms |
| 100회 | 100,000회 | 100ms |
| 1,000회 | 1,000,000회 | 1초 |

예를 들어 요청 한 건마다 값 1,000개를 검사한다고 가정합니다. **자바에서 반복문을 돌며** 값을 하나씩 C 함수에 넘기면 요청 한 건에 C 함수를 1,000번 호출합니다. 1,000 TPS에서는 **초당 1,000건 × 요청당 1,000회 = 초당 100만 회**입니다. 호출할 때마다 CPU 시간을 1µs 더 쓰면 100만 번에 총 1초가 더 듭니다. CPU 코어 하나를 1초 내내 사용하는 셈입니다.

이번에는 값 1,000개가 담긴 배열을 통째로 C 함수에 넘기고, **C 함수 안에서 반복문을 돌며** 값을 하나씩 검사합니다. 검사할 값은 그대로 1,000개지만 자바에서 C 함수를 호출하는 횟수는 요청당 한 번으로 줄어듭니다. 1,000 TPS에서는 **초당 1,000건 × 요청당 1회 = 초당 1,000회**입니다.

### 네이티브 함수의 실행 시간이 TPS에 미치는 영향

이번에는 함수를 한 번 호출하는 데 드는 비용이 아주 작다고 가정합니다. 요청마다 네이티브 함수를 한 번만 호출해도 처리량에 영향이 있을까요?

이 함수는 외부 서버에 검증을 요청한 뒤 응답을 받기까지 건당 0.1초를 기다립니다. 동기 호출이므로 작업 스레드는 함수가 돌아와야 다음 요청을 맡을 수 있습니다.

플랫폼 스레드 20개가 동시에 요청을 처리한다고 가정합니다. 다른 처리 시간을 모두 빼고 응답을 기다리는 시간만 계산하면 다음과 같습니다.

- 스레드 하나가 1초에 처리할 수 있는 요청은 **1초 ÷ 건당 0.1초 = 10건**입니다.
- 스레드 20개가 1초에 처리할 수 있는 요청은 **스레드당 10건 × 20개 = 200건**입니다.

따라서 서버 전체의 처리량은 **최대 200 TPS**입니다. 대기하는 동안 CPU를 거의 쓰지 않더라도 작업 스레드 20개가 모두 응답을 기다리면 새 요청은 순서를 기다려야 합니다.

그렇다면 1,000 TPS를 유지하려면 몇 개의 플랫폼 스레드가 필요할까요?

> **초당 1,000건 ÷ 스레드당 초당 10건 = 100개**

즉, 평균 100개의 플랫폼 스레드가 동시에 요청을 처리해야 합니다. 처리 시간이 길어지는 요청이나 다른 작업까지 고려한 스레드 풀의 권장 크기는 이 계산만으로 정할 수 없습니다.

### 가상 스레드를 쓰면 200 TPS를 넘길 수 있을까요?

**앞의 검증 함수를 그대로 쓰면 가상 스레드로 바꿔도 최대 200 TPS입니다.** JNI나 FFM으로 호출한 C 함수가 응답을 기다리는 0.1초 동안 가상 스레드를 실행하는 플랫폼 스레드(캐리어)도 함께 기다립니다. 캐리어 20개가 모두 대기 중이면 **21번째 요청은 앞선 호출 중 하나가 끝나야 검증을 시작할 수 있습니다.**

#### 가상 스레드는 왜 네이티브 함수에서 피닝될까요?

JVM은 캐리어의 실행 스택에 남아 있는 C 함수 호출을 중간에 떼어 두었다가 나중에 이어서 실행할 수 없습니다. 이렇게 가상 스레드가 캐리어에서 분리될 수 없는 상태를 <strong>피닝(pinning)</strong>이라고 합니다.

가상 스레드가 자바의 `Socket`으로 응답을 읽을 때는 데이터가 없어도 운영체제의 읽기 함수가 바로 반환합니다. 자바에서 응답을 기다리는 동안 JVM은 가상 스레드를 잠시 분리하고 **같은 캐리어에서 21번째 요청을 실행할 수 있습니다.**

<style>
.jp-pin,.jp-wait{margin:32px 0;border-block:2px solid var(--rule);color:var(--ink);line-height:1.55;word-break:keep-all;overflow-wrap:anywhere;break-inside:avoid}
.jp-pin figcaption,.jp-wait figcaption{padding:15px 0;border-bottom:1px solid var(--rule-soft);font-size:18px;font-weight:700;letter-spacing:-.02em}
.jp-pin small,.jp-wait small{display:block;color:var(--ink-3);font-size:14px;font-weight:400;margin-top:4px}
.jp-pin .jp-case{padding:20px 0}
.jp-pin .jp-case+.jp-case{border-top:1px solid var(--rule-soft)}
.jp-pin .jp-case-title{display:flex;align-items:baseline;gap:4px 14px;justify-content:space-between;flex-wrap:wrap;font-weight:700;font-size:16px}
.jp-pin .jp-case-title span{font-size:14px;font-weight:500;color:var(--ink-2)}
.jp-pin .jp-track{display:grid;grid-template-columns:86px minmax(0,3fr) minmax(0,1fr);font-size:14px;line-height:1.45;row-gap:4px;margin-top:10px;text-align:center}
.jp-pin .jp-track>span{display:grid;place-items:center;min-height:40px;padding:6px}
.jp-pin .jp-track .jp-who{text-align:left;justify-items:start;padding-left:0;font-weight:600}
.jp-pin .jp-track .jp-phase{color:var(--ink-3);font-size:13px;min-height:22px;padding:0 2px 2px}
.jp-pin .jp-axis{display:flex;align-items:center;gap:8px;color:var(--ink-3);font-size:13px;line-height:1.2;padding:0 2px}
.jp-pin .jp-axis i{position:relative;height:1px;flex:1;background:var(--rule-soft)}
.jp-pin .jp-axis i:after{content:"";width:6px;height:6px;border-right:1px solid var(--ink-3);border-top:1px solid var(--ink-3);position:absolute;right:0;top:-3px;transform:rotate(45deg)}
.jp-pin .jp-idle{background:var(--paper-2);color:var(--ink-2)}
.jp-pin .jp-bound{background:repeating-linear-gradient(135deg,transparent 0 6px,color-mix(in srgb,var(--ink) 8%,transparent) 6px 8px),var(--paper-2);font-weight:600}
.jp-pin .jp-active{background:var(--highlight);color:var(--accent-text);border-left:3px solid var(--accent);font-weight:700}
.jp-pin .jp-after{border-left:1px solid var(--rule-soft)}
.jp-pin .jp-track .jp-active.jp-after{border-left:3px solid var(--accent)}
.jp-wait table{display:table;width:100%;table-layout:fixed;margin:0;border:0;font-size:15px;font-variant-numeric:tabular-nums}
.jp-wait table :is(td,th){padding:12px 6px;text-align:right;vertical-align:middle;border-bottom:1px solid var(--rule-soft)}
.jp-wait table :is(td,th):first-child{width:37%;text-align:left;padding-left:0}
.jp-wait table td:last-child{color:var(--accent-text);font-weight:700}
.jp-wait table thead th{font-size:14px;font-weight:600}
.jp-wait .jp-method{font-size:13px;font-weight:400;color:var(--ink-3);display:block}
.jp-wait small{margin:0;padding:12px 0;border-top:1px solid var(--rule-soft)}
@media(max-width:660px){
 .jp-pin figcaption,.jp-wait figcaption{font-size:16px}
 .jp-pin .jp-case-title{display:grid;font-size:15px}
 .jp-pin .jp-track{grid-template-columns:54px minmax(0,1fr) 25%;font-size:13px}
 .jp-pin .jp-track>span{padding:6px 3px}
 .jp-pin .jp-track .jp-phase,.jp-pin .jp-axis{font-size:12px}
 .jp-pin .jp-axis{gap:4px}
 .jp-pin .jp-case-title span,.jp-pin small,.jp-wait small{font-size:13px}
 .jp-wait table :is(th,td),.jp-wait table thead th{font-size:13px;padding:10px 3px}
 .jp-wait table :is(td,th):first-child{width:31%}
 .jp-wait .jp-method{font-size:12px}
}
@media print{.jpid-flow{break-inside:avoid}}
</style>
<figure class="jp-pin" aria-labelledby="jp-pin-title">
  <figcaption id="jp-pin-title">A가 기다리는 100ms 동안 B는 실행될 수 있을까요?<small>캐리어는 한 개입니다. 가상 스레드 A가 대기를 시작할 때 B는 이미 실행할 준비가 끝났습니다.</small></figcaption>
  <div class="jp-case">
    <div class="jp-case-title">자바 소켓에서 응답을 기다릴 때<span>A와 캐리어를 분리할 수 있습니다.</span></div>
    <div class="jp-track">
      <span class="jp-phase"></span><div class="jp-axis">0ms<i></i>100ms</div><span class="jp-phase">대기 이후</span>
      <span class="jp-who">A</span><span class="jp-idle">캐리어에서 분리된 채 응답 대기</span><span class="jp-after">실행 재개</span>
      <span class="jp-who">캐리어</span><span class="jp-active">B 실행 가능</span><span class="jp-after">A 실행</span>
    </div>
  </div>
  <div class="jp-case">
    <div class="jp-case-title">JNI·FFM으로 부른 C 함수에서 기다릴 때<span>A가 캐리어에 고정됩니다.</span></div>
    <div class="jp-track">
      <span class="jp-phase"></span><div class="jp-axis">0ms<i></i>100ms</div><span class="jp-phase">대기 이후</span>
      <span class="jp-who">A</span><span class="jp-idle">C 함수 안에서 응답 대기</span><span class="jp-after">호출 완료</span>
      <span class="jp-who">캐리어</span><span class="jp-bound">A와 함께 대기 · B는 실행 대기</span><span class="jp-active jp-after">B 실행 가능</span>
    </div>
  </div>
</figure>

#### 같은 100ms를 기다려도 B가 실행되는 시점은 달라집니다

네트워크 상태에 따라 대기 시간이 달라지지 않도록 응답을 기다리는 부분만 타이머로 바꿨습니다. 가상 스레드 A가 B의 실행을 요청한 직후 100ms 동안 대기합니다. B가 할 일은 실행을 시작한 시각을 기록하는 것뿐입니다.

자바에서는 `Thread.sleep(100)`을 사용했습니다. JNI와 FFM에서는 둘 다 macOS의 [`usleep`](https://developer.apple.com/library/archive/documentation/System/Conceptual/ManPages_iPhoneOS/man3/usleep.3.html)에 100,000µs를 넘겼습니다.

앞의 예에서는 요청 20건이 캐리어 20개를 모두 사용하고 있었습니다. 이 실험에서는 A만 기다리므로 캐리어가 두 개라면 A가 첫 번째 캐리어에 피닝돼도 B는 두 번째 캐리어에서 실행될 수 있습니다. 그래서 **A가 기다리는 동안 같은 캐리어에서 B를 실행할 수 있는지** 확인하려고 캐리어를 일부러 하나로 제한했습니다.

<figure class="jp-wait" aria-labelledby="jp-wait-title">
  <figcaption id="jp-wait-title">B를 시작하도록 요청한 시점부터 걸린 시간</figcaption>
  <table aria-label="가상 스레드 A의 대기 종료와 B의 실행 시작까지 걸린 시간의 중앙값">
    <thead><tr><th scope="col">A의 대기 방식</th><th scope="col">A의 대기 종료</th><th scope="col">B의 실행 시작</th></tr></thead>
    <tbody>
      <tr><th scope="row">자바<span class="jp-method">Thread.sleep</span></th><td>105.170ms</td><td>0.094ms</td></tr>
      <tr><th scope="row">JNI<span class="jp-method">usleep</span></th><td>104.054ms</td><td>104.216ms</td></tr>
      <tr><th scope="row">FFM API<span class="jp-method">usleep</span></th><td>103.808ms</td><td>103.912ms</td></tr>
    </tbody>
  </table>
  <small>macOS에서 각 방식을 14회씩 실행했습니다. 초기화 작업이 측정값에 미치는 영향을 줄이려고 처음 3회는 예열용으로 실행하고, 나머지 11회의 중앙값을 각 열에 표시했습니다. 실제로 실행을 재개하는 시점은 운영체제와 JVM의 스케줄링에 따라 달라집니다.</small>
</figure>

자바에서 B가 빠르게 실행을 시작한 이유는 **A가 `Thread.sleep(100)`으로 기다리는 동안 캐리어에 피닝되지 않았기 때문입니다.** JVM은 A를 캐리어에서 분리하고 같은 캐리어에서 B를 실행했습니다. 11회 모두 A가 깨어나기 전에 B가 실행됐습니다.

JNI와 FFM에서는 A가 `usleep` 안에서 기다리는 동안 유일한 캐리어에 피닝됐습니다. 두 방식으로 각각 11회씩 측정한 결과, B는 항상 A가 C 함수에서 돌아온 뒤에야 실행됐습니다.

<details class="jp-more">
<summary>두 가상 스레드의 실행 시점을 측정한 코드</summary>

`Pinning.java`의 `sample()`을 실행하는 가상 스레드가 A입니다. B를 시작하기 직전에 시간을 재기 시작합니다. A는 대기가 끝난 시각을 기록한 뒤 `b.join()`으로 B가 끝나기를 기다립니다. 따라서 B를 기다린 시간은 A의 측정값에 포함되지 않습니다. 코드는 B의 시작 시점, A의 대기 종료 시점 순서로 출력합니다.

```java
import java.lang.foreign.*;
import java.lang.invoke.MethodHandle;
import java.util.Arrays;
import java.util.concurrent.Executors;
import static java.lang.foreign.ValueLayout.JAVA_INT;

public class Pinning {
    static { System.loadLibrary("pause"); }
    static native int pause(int micros);

    static final Linker LINKER = Linker.nativeLinker();
    static final MethodHandle USLEEP = LINKER.downcallHandle(
        LINKER.defaultLookup().find("usleep").orElseThrow(),
        FunctionDescriptor.of(JAVA_INT, JAVA_INT));

    static void wait100ms(String mode) throws Throwable {
        switch (mode) {
            case "Java" -> Thread.sleep(100);
            case "JNI" -> {
                if (pause(100_000) != 0) throw new AssertionError();
            }
            case "FFM" -> {
                int rc = (int) USLEEP.invokeExact(100_000);
                if (rc != 0) throw new AssertionError();
            }
        }
    }

    // 이 메서드를 실행하는 가상 스레드가 A입니다.
    static long[] sample(String mode) {
        long[] elapsed = new long[2];
        long start = System.nanoTime();
        Thread b = Thread.startVirtualThread(() -> {
            elapsed[0] = System.nanoTime() - start; // B가 실행을 시작한 시점
        });
        try {
            wait100ms(mode);
            elapsed[1] = System.nanoTime() - start; // A가 대기에서 돌아온 시점
            b.join();
        } catch (Throwable t) {
            throw new RuntimeException(t);
        }
        return elapsed;
    }

    public static void main(String[] args) throws Exception {
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            for (String mode : new String[]{"Java", "JNI", "FFM"}) {
                long[] started = new long[11], returned = new long[11];
                for (int i = -3; i < 11; i++) {
                    long[] t = executor.submit(() -> sample(mode)).get();
                    if (i < 0) continue; // 처음 3회는 결과에서 제외 (예열)
                    started[i] = t[0];
                    returned[i] = t[1];
                    System.out.printf("%s %d %d %d%n", mode, i, t[0], t[1]);
                }
                Arrays.sort(started);
                Arrays.sort(returned);
                System.out.printf("%s median %.3f %.3f ms%n",
                        mode, started[5] / 1e6, returned[5] / 1e6);
            }
        }
    }
}
```

JNI로 호출하는 `pause.c`입니다. FFM에서는 같은 `usleep`을 자바에서 직접 연결합니다.

```c
#include "Pinning.h"
#include <unistd.h>
JNIEXPORT jint JNICALL Java_Pinning_pause(JNIEnv *env, jclass cls, jint micros) {
    return usleep((useconds_t) micros);
}
```

두 스케줄러 옵션은 캐리어 하나를 두고 실행 순서를 비교하기 위한 실험 조건입니다.

```bash
javac -h . Pinning.java
cc -dynamiclib -I"$JAVA_HOME/include" -I"$JAVA_HOME/include/darwin" pause.c -o libpause.dylib
java --enable-native-access=ALL-UNNAMED -Djava.library.path=. \
     -Djdk.virtualThreadScheduler.parallelism=1 \
     -Djdk.virtualThreadScheduler.maxPoolSize=1 Pinning
```

</details>

#### 어떤 호출이 다른 요청까지 지연시킬까요?

`getpid()`처럼 바로 값을 돌려주는 함수는 피닝도 짧게 끝납니다. 검증 함수가 캐리어 20개를 모두 붙잡고 응답을 기다리면 **검증과 무관한 요청도 밀립니다.** 예를 들어 같은 스케줄러에서 서버 상태를 확인하는 가상 스레드도 캐리어가 하나 빌 때까지 기다려야 합니다.

<style>
.jp-hc{margin:32px 0;border-block:2px solid var(--rule);color:var(--ink);line-height:1.5;word-break:keep-all;overflow-wrap:anywhere;font-size:15px;break-inside:avoid;--hc-arrive:16.4%;--hc-end:82%}
.jp-hc figcaption{font-size:18px;font-weight:700;letter-spacing:-.02em;padding-top:14px}
.jp-hc .hc-option{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 12px;padding:10px 0 14px;color:var(--ink-2);border-bottom:1px solid var(--rule-soft)}
.jp-hc .hc-switch{display:flex;gap:4px}
.jp-hc label{display:block;position:relative;cursor:pointer}
.jp-hc input{position:absolute;width:1px;height:1px;opacity:0}
.jp-hc label span{display:block;min-width:66px;padding:7px 14px;text-align:center;border:1px solid var(--rule-soft);font-weight:600}
.jp-hc label:hover span{border-color:var(--accent)}
.jp-hc input:focus-visible+span{outline:2px solid var(--accent);outline-offset:2px}
.jp-hc input:checked+span{background:var(--highlight);border-color:var(--accent-text);color:var(--accent-text)}
.jp-hc .hc-chart{display:grid;grid-template-columns:130px minmax(0,1fr);row-gap:12px;align-items:center;padding:15px 0 18px}
.jp-hc .hc-label{font-weight:700}
.jp-hc .hc-label small{display:block;font-weight:400;color:var(--ink-3);font-size:13px}
.jp-hc .hc-time,.jp-hc .hc-row{position:relative}
.jp-hc .hc-time{grid-column:2;font:13px/20px var(--font-mono);height:20px;color:var(--ink-2)}
.jp-hc .hc-time span{position:absolute;white-space:nowrap;left:var(--hc-arrive);transform:translateX(-50%);color:var(--accent-text)}
.jp-hc .hc-time span+span{left:var(--hc-end);color:var(--ink-2)}
.jp-hc .hc-row{height:54px;background:var(--paper-2);isolation:isolate}
.jp-hc .hc-row>span{position:absolute;top:0;bottom:0;display:flex;align-items:center;justify-content:center;text-align:center}
.jp-hc .hc-call{left:0;right:calc(100% - var(--hc-end));background:repeating-linear-gradient(135deg,transparent 0 6px,color-mix(in srgb,var(--ink) 7%,transparent) 6px 8px);font-weight:600;border-right:1px solid var(--ink-3)}
.jp-hc .hc-done{left:var(--hc-end);right:0;color:var(--ink-2)}
.jp-hc .hc-request{background:transparent}
.jp-hc .hc-request:before{content:"";position:absolute;left:var(--hc-arrive);bottom:0;height:calc(200% + 20px);border-left:1px dashed var(--accent-text);z-index:1}
.jp-hc .hc-request:after{content:"";position:absolute;left:var(--hc-arrive);top:-1px;width:9px;height:9px;transform:translate(-45%,-40%) rotate(45deg);background:var(--accent-text);z-index:2}
.jp-hc .hc-wait{left:var(--hc-arrive);right:calc(100% - var(--hc-end));background:var(--highlight);color:var(--accent-text);font-weight:700}
.jp-hc .hc-run{left:var(--hc-end);width:calc(100% - var(--hc-end));background:var(--accent-text);color:var(--paper);font-weight:700}
.jp-hc .hc-result{padding:12px 0;border-top:1px solid var(--rule-soft);color:var(--ink-2)}
.jp-hc .hc-result b{color:var(--accent-text)}
.jp-hc .hc-free,.jp-hc:has(.hc-19:checked) .hc-full,.jp-hc:has(.hc-19:checked) .hc-wait{display:none}
.jp-hc:has(.hc-19:checked) .hc-free{display:block}
.jp-hc:has(.hc-19:checked) .hc-run{left:var(--hc-arrive)}
@media(max-width:660px){
 .jp-hc{font-size:13px}
 .jp-hc figcaption{font-size:16px}
 .jp-hc .hc-chart{grid-template-columns:87px minmax(0,1fr);row-gap:10px}
 .jp-hc .hc-label small,.jp-hc .hc-time{font-size:12px}
 .jp-hc label span{min-width:51px;padding:8px}
 .jp-hc .hc-time span{transform:translateX(-11%)}
 .jp-hc .hc-time span+span{transform:translateX(-50%)}
 .jp-hc .hc-row{height:48px}
 .jp-hc .hc-request:before{height:calc(200% + 15px)}
}
</style>
<figure class="jp-hc" aria-labelledby="hc-title">
  <figcaption id="hc-title"><span class="hc-full">서버 상태 확인도 80ms를 기다립니다</span><span class="hc-free">서버 상태 확인이 바로 시작됩니다</span></figcaption>
  <div class="hc-option" role="radiogroup" aria-label="캐리어가 20개일 때 동시 검증 요청 수">
    <span>캐리어 20개 · 동시 검증 요청</span>
    <div class="hc-switch">
      <label><input type="radio" name="hc-used" value="20" checked><span>20건</span></label>
      <label><input type="radio" name="hc-used" value="19" class="hc-19"><span>19건</span></label>
    </div>
  </div>
  <div class="hc-chart" aria-hidden="true">
    <div class="hc-time">0ms<span>20ms 도착</span><span>100ms</span></div>
    <div class="hc-label">검증 요청<small>C 함수 호출</small></div>
    <div class="hc-row"><span class="hc-call">외부 응답 대기</span><span class="hc-done">완료</span></div>
    <div class="hc-label">서버 상태 확인<small>검증과 무관</small></div>
    <div class="hc-row hc-request"><span class="hc-wait">80ms 대기</span><span class="hc-run">시작</span></div>
  </div>
  <div class="hc-result" aria-live="polite">
    <span class="hc-full">캐리어 20개가 모두 검증 응답을 기다립니다. <b>100ms에 검증이 끝나야 상태 확인을 시작할 수 있습니다.</b></span>
    <span class="hc-free">검증 요청 19건이 캐리어 19개를 사용합니다. <b>남은 캐리어 하나가 20ms에 바로 상태 확인을 시작합니다.</b></span>
  </div>
</figure>

JNI를 FFM으로 바꿔도 같은 C 함수 안에서 기다리면 피닝은 그대로 발생합니다. 비동기 검증 함수가 있다면 검증을 시작한 뒤 자바로 돌아와 결과를 기다릴 수 있습니다. 동기 호출만 가능하다면 검증을 크기와 대기열을 제한한 별도 플랫폼 스레드 풀에 맡기고 가상 스레드는 `Future.get()`으로 결과를 기다리며 캐리어를 반납할 수 있습니다.

별도 풀에 스레드가 20개라면 검증 처리량은 여전히 최대 200 TPS입니다. 대신 검증을 기다리는 동안 다른 요청이 캐리어를 사용할 수 있습니다.

JNI든 FFM이든 네이티브 함수를 자주 호출하면 호출 비용이 쌓입니다. 요청당 한 번만 호출해도 캐리어를 오래 붙잡으면 다른 요청까지 밀릴 수 있습니다.
