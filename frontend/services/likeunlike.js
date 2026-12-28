import { axios } from "../utils/axios";

export const likeUnlike = async ({ graphId }) => axios
  .post("/like-unlike", null, {
    params: {
      graphId,
    },
  })
  .then((response) => response.data);

export const getkeywordTracking = async ({
  skip, take, orderBy, order, search,
}) => axios
  .get("/like-unlike/all-likes", {
    params: {
      skip,
      take,
      search,
      orderBy,
      order,
    },
  })
  .then((response) => response.data);
