package main

import (
	"embed"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"runtime"
	"syscall"
	"time"
)

//go:embed all:site
var embeddedSite embed.FS

func main() {
	sub, err := fs.Sub(embeddedSite, "site")
	if err != nil {
		fatal("读不出内置页面：%v", err)
	}

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		fatal("无法打开本地端口：%v", err)
	}
	url := "http://" + ln.Addr().String() + "/"

	mux := http.NewServeMux()
	mux.Handle("/", http.FileServer(http.FS(sub)))
	server := &http.Server{Handler: mux}
	go func() {
		_ = server.Serve(ln)
	}()

	// Give the server a moment, then open the system browser.
	time.Sleep(200 * time.Millisecond)
	if err := openBrowser(url); err != nil {
		fmt.Fprintf(os.Stderr, "浏览器没打开成功，请手动访问：%s\n%v\n", url, err)
	}

	waitToExit(url)
	_ = server.Close()
}

func waitToExit(url string) {
	msg := "沪宅图鉴已在浏览器中打开：\n" + url + "\n\n关闭本对话框（或按确定）就会退出程序。"
	switch runtime.GOOS {
	case "windows":
		windowsMessageBox("沪宅图鉴", msg)
		return
	case "darwin":
		cmd := exec.Command("osascript", "-e",
			`display dialog "沪宅图鉴已在浏览器中打开。点击确定将退出。" buttons {"确定"} default button 1 with title "沪宅图鉴"`)
		if cmd.Run() == nil {
			return
		}
	default:
		for _, c := range [][]string{
			{"zenity", "--info", "--title=沪宅图鉴", "--text=" + msg},
			{"kdialog", "--title", "沪宅图鉴", "--msgbox", msg},
		} {
			if _, err := exec.LookPath(c[0]); err == nil {
				if exec.Command(c[0], c[1:]...).Run() == nil {
					return
				}
			}
		}
	}

	fmt.Println("沪宅图鉴已打开：", url)
	fmt.Println("关闭本窗口，或按 Ctrl+C，即可退出。")
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt, syscall.SIGTERM)
	<-sig
}

func openBrowser(url string) error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("cmd", "/c", "start", "", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	return cmd.Start()
}

func fatal(format string, args ...any) {
	fmt.Fprintf(os.Stderr, format+"\n", args...)
	os.Exit(1)
}
