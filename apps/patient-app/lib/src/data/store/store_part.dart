/// Whose data something in the store is, so that it can be erased alone
/// (spec A-11b, criterion 31): signing out erases everything, a removed person
/// or a file that closed erases only its part.
sealed class StorePart {
  const new();

  /// The part written as [path]; null when it is none.
  static StorePart? tryParse(String path) => switch (path.split('/')) {
    ['account'] => const AccountPart(),
    ['person', final person] => PersonPart(person),
    ['person', final person, 'link', final link] => LinkPart(
      personId: person,
      linkId: link,
    ),
    _ => null,
  };

  /// How the part is written in the store: `account`, `person/<id>` or
  /// `person/<id>/link/<linkId>`. Erasing a part erases what lies under it.
  String get path;
}

/// What belongs to the account itself: the inbox, the last view of the home.
final class AccountPart extends StorePart {
  /// The account's part.
  const new();

  @override
  String get path => 'account';
}

/// What belongs to one person of the account, in no clinic in particular.
final class PersonPart extends StorePart {
  /// The part of the person [personId].
  new(this.personId) {
    _checkId(personId);
  }

  /// The person's id.
  final String personId;

  @override
  String get path => 'person/$personId';
}

/// What one clinic's file gave about one person: gone when that link ends.
final class LinkPart extends StorePart {
  /// The part of [personId]'s link [linkId].
  new({required this.personId, required this.linkId}) {
    _checkId(personId);
    _checkId(linkId);
  }

  /// The person's id.
  final String personId;

  /// The link's id.
  final String linkId;

  @override
  String get path => 'person/$personId/link/$linkId';
}

/// Ids are the server's UUIDs; anything else could reach into another part.
void _checkId(String id) {
  if (!RegExp(r'^[0-9A-Za-z-]+$').hasMatch(id)) {
    throw ArgumentError('not an id');
  }
}
