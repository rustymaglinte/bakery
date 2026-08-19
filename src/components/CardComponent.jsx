import Card from 'react-bootstrap/Card';
import ListGroup from 'react-bootstrap/ListGroup';
import "./CardComponent.css"

const CardComponent = (props) => {
  return (
    <Card>
      <Card.Img variant="top" src={props.src} />
      <Card.Body>
        <Card.Title>{props.title}</Card.Title>
        <Card.Text>
          {props.description}
        </Card.Text>
      </Card.Body>
      <ListGroup className="list-group-flush">
        <ListGroup.Item>{props.price}</ListGroup.Item>       
      </ListGroup>
    </Card>
  );
}

export default CardComponent;