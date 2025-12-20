"use client"

import MovieGrid from "@/components/movie-grid";
import {useSelector} from "react-redux";
import {RootState} from "@/store/store";
import {useEffect} from "react";

export default function App() {


    useEffect(() => {
        localStorage.clear()
    } , [])

    return (
        <>

            <iframe frameBorder="0" allow="clipboard-write"  width="614" height="556" src="https://music.yandex.com/iframe/playlist/isardor859@gmail.com/3">Listen to <a href="https://music.yandex.com/playlists/lk.775f4577-2b3c-48c4-8c60-90bd8d70be49?utm_source=web&utm_medium=copy_link">My Favorites</a> — <a href="https://music.yandex.com/users/isardor859@gmail.com">isardor859@gmail.com</a> on Yandex Music</iframe>

            <MovieGrid/>

            {/*<HomePage/>*/}
            {/*<MustWatch/>*/}

            {/*<Header/>*/}
            {/*<MainMenu />*/}
            {/*<SecureScreenWrapper>*/}
            {/*    <Router>*/}
            {/*        <Routes>*/}
            {/*            <Route path="/" element={<HomePage/>}/>*/}
            {/*            <Route path="/movie/:id" element={<MovieDetailPage/>}/>*/}
            {/*            <Route path="/mustwatch" element={<>dadasd</>}/>*/}
            {/*        </Routes>*/}
            {/*    </Router>*/}
            {/*</SecureScreenWrapper>*/}
        </>
    )
}
